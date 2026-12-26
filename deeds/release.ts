/** The next version of a game, out of its commits. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Project } from '../build/project'
import { changesText, type Message, nextVersion, readMessage } from '../studio/commits'
import { type Deed, sh } from './deed'
import { triple } from './versions'

const out = async (p: Project, args: string[]) => {
  const r = await sh(['git', ...args], p.root)
  return r.code ? '' : r.out.trim()
}
/** Every commit since the last version that was tagged. */
async function since(p: Project) {
  const tag = await out(p, ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*']),
    raw = await out(p, ['log', '--format=%B%x00', ...(tag ? [`${tag}..HEAD`] : [])]),
    all = raw
      .split('\0')
      .map((t) => t.trim())
      .filter(Boolean),
    read = all.map(readMessage).filter((m): m is Message => !!m)
  return { tag, read, odd: all.length - read.length }
}
const release: Deed = {
  name: 'release',
  about:
    'What is new since the last version, and which version comes next, worked out from the commits (feat, fix). With `make` it writes that version into package.json and CHANGELOG.md, commits it and tags it here. Nothing leaves this computer. Make one only when the person asks for it.',
  asks: {
    make: { kind: 'boolean', about: 'Really make it. Without it: only say what it would be.' },
    as: { kind: 'string', about: 'Another number than the one that comes out, such as 1.0.0.' },
  },
  does: 'writes',
  async run(p, { make, as }) {
    const { tag, read, odd } = await since(p),
      next = ((as as string) ?? nextVersion(p.version, read) ?? '').replace(/^v/, ''),
      day = new Date().toISOString().slice(0, 10),
      strange = odd ? `\n${odd} commits do not say what kind they are, and are left out.` : ''
    if (!next) return { text: `Nothing a player would notice since ${tag || 'the beginning'}.${strange}` }
    if (!triple(next)) throw new Error('a version is such as 1.2.0')
    const text = changesText(next, day, read)
    if (!make) return { text: `${p.version} would become ${next}\n\n${text}${strange}`, data: { next } }
    if (await out(p, ['status', '--porcelain'])) throw new Error('commit what has changed first')
    if (await out(p, ['tag', '--list', `v${next}`])) throw new Error(`v${next} is there already`)
    const own = p.s.version ? 'backlot.json' : 'package.json',
      log = p.at('CHANGELOG.md'),
      was = existsSync(log) ? readFileSync(log, 'utf8') : '# Changes\n'
    writeFileSync(p.at(own), readFileSync(p.at(own), 'utf8').replace(/("version": )".*?"/, `$1"${next}"`))
    writeFileSync(
      log,
      was.includes('\n## ') ? was.replace('\n## ', `\n${text}\n## `) : `${was.trimEnd()}\n\n${text}`,
    )
    for (const args of [
      ['add', '--', p.at(own), log],
      ['commit', '--quiet', '-m', `chore(release): ${next}`],
      ['tag', '-a', `v${next}`, '-m', `${p.s.name} ${next}`],
    ]) {
      const r = await sh(['git', ...args], p.root)
      if (r.code) throw new Error(r.err.trim())
    }
    return { text: `${p.s.name} ${next}, tagged here as v${next}. Not pushed.\n\n${text}`, data: { next } }
  },
}
export const RELEASE = [release]
