/** `backlot new <folder> --from <game>`: a new game out of one that is there. Everything it is made of comes along; what belongs to the life of the
    other one stays there: its history, what was built, what the person said about it, and its plan. */
import { cpSync, existsSync, lstatSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { BACKLOT, project, type Project } from './project'

/** Folders and files that are never a part of another game, wherever they lie. */
const NEVER =
  /(^|\/)(node_modules|\.git|\.backlot|\.lens|\.DS_Store|\.env[^/]*|[^/]*\.tsbuildinfo|bun\.lockb?|package-lock\.json)(\/|$)/
/** At the top: what was said, planned and released, and what only belongs to somebody's own computer. */
const LEFT = [
  'review.json',
  'plan.json',
  'CHANGELOG.md',
  '.claude/settings.local.json',
  '.claude/launch.json',
]
const NEEDS = ['package.json', 'tsconfig.json', '.gitignore', '.mcp.json', '.githooks']
const TEXT = /\.(tsx?|jsx?|mjs|json|css|html|md|txt|svg|toml|ya?ml)$/

const every = (dir: string, at = dir): string[] =>
  readdirSync(at, { withFileTypes: true }).flatMap((e) => {
    const p = join(at, e.name),
      name = relative(dir, p).split(sep).join('/')
    return NEVER.test(name) ? [] : e.isDirectory() ? every(dir, p) : [name]
  })
/** What git knows or would take: so nothing that is kept out of it, such as a key, wanders into another game. Without git: everything. */
function filesOf(p: Project): string[] {
  const r = Bun.spawnSync(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      ...{ cwd: p.root, stdout: 'pipe', stderr: 'ignore' },
    }),
    all = r.success ? [...new Set(r.stdout.toString().split('\0').filter(Boolean))] : every(p.root),
    out = relative(p.root, p.out).split(sep).join('/')
  return all.filter(
    (f) =>
      !NEVER.test(f) &&
      !LEFT.includes(f) &&
      !(out && !out.startsWith('..') && f.startsWith(`${out}/`)) &&
      !!lstatSync(join(p.root, f), { throwIfNoEntry: false })?.isFile(),
  )
}
const plain = (s: string) => s.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
/** The old name wherever it is said. In code a name of one word may as well be a word of the code, so there it has to stand alone between quotes
    or tags. */
export function rename(text: string, file: string, was: { name: string; id: string }, now: typeof was) {
  const said = now.name.replace(/['"`\\<>{}]/g, '\u2019'),
    words = /\.(md|txt)$/.test(file) || /\s/.test(was.name),
    name = words
      ? new RegExp(`(?<![\\w-])${plain(was.name)}(?![\\w-])`, 'g')
      : new RegExp(`(?<=['"\`>])${plain(was.name)}(?=['"\`<])`, 'g')
  return text
    .replace(name, () => said)
    .replace(new RegExp(`(?<![\\w.-])${plain(was.id)}(?![\\w-])`, 'g'), () => now.id)
}
/** Copies it and gives it its own name. Gives back the files in which the old name stood. */
export function copy(from: string, to: string, now: { name: string; id: string }): string[] {
  if (!existsSync(join(resolve(from), 'backlot.json')))
    throw new Error(`${resolve(from)} is no game: there is no backlot.json in it`)
  const p = project(resolve(from)),
    inside = relative(p.root, to)
  if (!inside.startsWith('..') && resolve(inside) !== inside)
    throw new Error('a new game cannot lie inside the one it is made from')
  const was = { name: p.s.name, id: p.s.id },
    told: string[] = []
  for (const f of filesOf(p)) {
    const at = join(to, f)
    cpSync(join(p.root, f), at)
    if (!TEXT.test(f) || f === 'package.json' || f === 'backlot.json' || statSync(at).size > 1e6) continue
    const text = readFileSync(at, 'utf8'),
      next = rename(text, f, was, now)
    if (next === text) continue
    writeFileSync(at, next)
    told.push(f)
  }
  // what a project of its own needs, and an example inside a larger repository has not
  for (const f of NEEDS)
    if (!existsSync(join(to, f))) cpSync(join(BACKLOT, 'template', f), join(to, f), { recursive: true })
  return told
}
