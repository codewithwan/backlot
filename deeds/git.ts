/** What changed, and keeping it: the few things of git a person needs every day. Nothing here can lose work: there is no force, no reset and no
    delete, and what is put aside can be taken back. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Project } from '../build/project'
import { wrongWith } from '../studio/commits'
import { findCard, onCard, readPlan } from './board'
import { type Deed, sh } from './deed'

export type Changed = {
  file: string
  /** new, changed, gone, renamed, or both (somebody else changed it too). */
  how: 'new' | 'changed' | 'gone' | 'renamed' | 'both'
}
export type State = {
  branch: string
  /** Where it is pushed to, or nothing yet. */ up: string | null
  ahead: number
  behind: number
  remote: string | null
  files: Changed[]
}
const git = async (p: Project, args: string[], stdin?: string) => {
  const r = await sh(['git', '-c', 'core.quotepath=off', ...args], p.root, undefined, stdin)
  if (r.code) throw new Error((r.err || r.out).trim() || `git ${args[0]} did not work`)
  return r.out
}
/** Reads `git status --porcelain=v2 --branch -z`. */
export function readState(raw: string): Omit<State, 'remote'> {
  const s: Omit<State, 'remote'> = { branch: '', up: null, ahead: 0, behind: 0, files: [] },
    parts = raw.split('\0')
  for (let i = 0; i < parts.length; i++) {
    const l = parts[i]
    if (l.startsWith('# branch.head ')) s.branch = l.slice(14)
    else if (l.startsWith('# branch.upstream ')) s.up = l.slice(18)
    else if (l.startsWith('# branch.ab '))
      [s.ahead, s.behind] = l
        .slice(12)
        .split(' ')
        .map((n) => Math.abs(+n))
    else if (l.startsWith('? ')) s.files.push({ file: l.slice(2), how: 'new' })
    else if (l.startsWith('u ')) s.files.push({ file: l.split(' ').slice(10).join(' '), how: 'both' })
    else if (l.startsWith('1 ')) {
      const xy = l.slice(2, 4)
      const how = xy.includes('D') ? 'gone' : xy.startsWith('A') ? 'new' : 'changed'
      s.files.push({ file: l.split(' ').slice(8).join(' '), how })
    } else if (l.startsWith('2 ')) {
      s.files.push({ file: l.split(' ').slice(9).join(' '), how: 'renamed' })
      // the name it had before comes after it
      i++
    }
  }
  return s
}
export async function stateOf(p: Project): Promise<State> {
  const raw = await git(p, ['status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all']),
    remote = (await sh(['git', 'remote', 'get-url', 'origin'], p.root)).out.trim()
  // an address may carry a password: nobody needs to see that
  return { ...readState(raw), remote: remote.replace(/\/\/[^/@]*@/, '//') || null }
}
/** Files that may be named: only those git says have changed. */
async function named(p: Project, files: unknown): Promise<string[]> {
  const s = await stateOf(p),
    all = s.files.map((f) => f.file),
    want = (files as string[] | undefined) ?? all,
    odd = want.find((f) => !all.includes(f))
  if (odd) throw new Error(`${odd} has not changed`)
  return want
}
const top = async (p: Project) => (await git(p, ['rev-parse', '--show-toplevel'])).trim()
/** A name git takes for a branch, and that is no option. */
const branch = (v: unknown) => {
  if (!/^[\w][\w./-]{0,80}$/.test(v as string) || (v as string).includes('..'))
    throw new Error(`"${v}" is no good name for a branch`)
  return v as string
}
const MOST = 200_000
const short = (t: string) => (t.length > MOST ? `${t.slice(0, MOST)}\n(the rest is left out)` : t)
/** A new file has nothing to be compared with: all of it is new. */
function fresh(root: string, file: string) {
  const at = join(root, file)
  if (!existsSync(at) || !statSync(at).isFile()) return ''
  const raw = readFileSync(at)
  if (raw.includes(0)) return `new file ${file} (${raw.length} bytes, no text)\n`
  const text = raw.toString()
  return `new file ${file}\n${text
    .replace(/\n$/, '')
    .split('\n')
    .map((l) => `+${l}`)
    .join('\n')}\n`
}

const state: Deed = {
  name: 'git_state',
  about: 'Which branch, how far ahead or behind, and which files changed.',
  ...{ asks: {}, does: 'reads' },
  async run(p) {
    const s = await stateOf(p)
    return {
      text: `${s.branch}${s.up ? `, ${s.ahead} to push, ${s.behind} to pull` : ', not pushed yet'}\n${s.files.map((f) => `${f.how} ${f.file}`).join('\n') || 'nothing changed'}`,
      data: s,
    }
  },
}
const diff: Deed = {
  name: 'git_diff',
  about: 'What changed line by line: in one file, in everything, or in one commit.',
  asks: {
    file: { kind: 'string', about: 'One changed file. Without it: all of them.' },
    commit: { kind: 'string', about: 'A commit from git_log, to see what it changed.' },
  },
  does: 'reads',
  async run(p, { file, commit }) {
    if (commit) {
      if (!/^[0-9a-f]{7,40}$/.test(commit as string))
        throw new Error('a commit is seven or more letters and digits')
      return {
        text: short(
          await git(p, ['show', '--stat', '--patch', '--format=%h %an, %ar%n%n%B', commit as string]),
        ),
      }
    }
    const s = await stateOf(p),
      root = await top(p),
      files = await named(p, file ? [file] : undefined),
      old = files.filter((f) => s.files.find((q) => q.file === f)?.how !== 'new'),
      first = (await sh(['git', 'rev-parse', '--verify', 'HEAD'], p.root)).code !== 0
    const text = old.length && !first ? await git(p, ['-C', root, 'diff', 'HEAD', '--', ...old]) : '',
      added = files.filter((f) => first || !old.includes(f)).map((f) => fresh(root, f))
    return { text: short([text, ...added].filter(Boolean).join('\n')) || 'nothing changed' }
  },
}
export type Commit = { id: string; who: string; when: string; what: string }
const log: Deed = {
  name: 'git_log',
  about: 'The last commits of this branch, newest first.',
  asks: { many: { kind: 'number', about: 'How many, 30 without it.' } },
  does: 'reads',
  async run(p, { many }) {
    const n = Math.min(500, Math.max(1, Math.round((many as number) ?? 30))),
      r = await sh(['git', 'log', `-${n}`, '--format=%h%x09%an%x09%ar%x09%s'], p.root),
      data = r.out
        .split('\n')
        .filter(Boolean)
        .map((l): Commit => {
          const [id, who, when, ...what] = l.split('\t')
          return { id, who, when, what: what.join('\t') }
        })
    return {
      text: data.map((c) => `${c.id} ${c.when}: ${c.what}`).join('\n') || 'nothing was committed yet',
      data,
    }
  },
}
const commit: Deed = {
  name: 'git_commit',
  about:
    'Keeps the changed files, all or only those named, with a line that says what changed. One commit for one thing. Nothing leaves this computer.',
  asks: {
    message: {
      kind: 'string',
      must: true,
      about:
        'Its kind, the part of the game, and what is different now: "feat(robot): it can swim", "fix(menu): the button can be reached". More may follow after an empty line. Kinds: feat, fix, perf, refactor, docs, test, build, ci, chore, style, revert.',
    },
    files: { kind: 'strings', about: 'Only these changed files. Without it: all.' },
    card: { kind: 'string', about: 'The card of the plan this belongs to: the commit is written on it.' },
  },
  does: 'writes',
  async run(p, { message, files, card }) {
    const wrong = wrongWith((message as string).trim())
    if (wrong) throw new Error(wrong)
    const list = await named(p, files),
      root = await top(p)
    if (!list.length) throw new Error('nothing changed')
    if (card) findCard(readPlan(p), card)
    await git(p, ['-C', root, 'add', '-A', '--', ...list])
    await git(p, ['-C', root, 'commit', '--only', '-F', '-', '--', ...list], message as string)
    const kept = (await git(p, ['log', '-1', '--format=%h %s'])).trim(),
      [id] = kept.split(' ')
    if (card) onCard(p, card, (c) => ({ ...c, commits: [...c.commits, id] }))
    return { text: `kept as ${kept}` }
  },
}
const branches: Deed = {
  name: 'git_branch',
  about: 'Lists the branches, or goes to one. A new name makes a new branch from here.',
  asks: { to: { kind: 'string', about: 'The branch to go to.' } },
  does: 'writes',
  async run(p, { to }) {
    const list = async () =>
      (await git(p, ['branch', '--format=%(refname:short)'])).split('\n').filter(Boolean)
    if (to) await git(p, ['switch', ...((await list()).includes(branch(to)) ? [] : ['--create']), branch(to)])
    const now = (await stateOf(p)).branch,
      data = await list()
    return { text: data.map((b) => `${b === now ? '* ' : '  '}${b}`).join('\n'), data: { now, list: data } }
  },
}
const aside: Deed = {
  name: 'git_aside',
  about:
    'Puts changed files aside, or takes the last ones that were put aside back. Nothing is lost. The plan and what the person said stay, unless they are named.',
  asks: {
    files: { kind: 'strings', about: 'Only these changed files. Without it: all.' },
    back: { kind: 'boolean', about: 'Take back what was put aside last.' },
  },
  does: 'writes',
  async run(p, { files, back }) {
    if (back) return { text: (await git(p, ['stash', 'pop'])).trim().split('\n').at(-1)! }
    const list = (await named(p, files)).filter((f) => files || !/(^|\/)(plan|review)\.json$/.test(f))
    if (!list.length) throw new Error('nothing changed')
    await git(p, ['-C', await top(p), 'stash', 'push', '-u', '-m', 'put aside in the Studio', '--', ...list])
    return { text: `${list.length} put aside` }
  },
}
const push: Deed = {
  name: 'git_push',
  about:
    'Sends the commits of this branch to the remote, for example GitHub. Never overwrites what is there. Ask the person first.',
  ...{ asks: {}, does: 'sends', slow: true },
  async run(p) {
    const s = await stateOf(p)
    if (!s.remote) throw new Error('there is no remote yet: git remote add origin <address>')
    await git(p, ['push', ...(s.up ? [] : ['--set-upstream', 'origin', s.branch])])
    return { text: `${s.branch} is on ${s.remote}` }
  },
}
const pull: Deed = {
  name: 'git_pull',
  about:
    'Takes over what others have pushed to this branch. Stops when both sides changed something, and changes nothing then.',
  ...{ asks: {}, does: 'writes', slow: true },
  async run(p) {
    return { text: (await git(p, ['pull', '--ff-only'])).trim() }
  },
}
export const GIT = [state, diff, log, commit, branches, aside, push, pull]
