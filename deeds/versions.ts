/** Which Backlot a game uses, whether there is a newer one, and going to it. A game names its version in package.json and stays there until somebody
    updates it: a new Backlot never changes a game by itself. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { follow } from '../build/cache'
import { SOURCE } from '../build/engine'
import { type Project, BACKLOT, VERSION } from '../build/project'
import { type Deed, sh } from './deed'

/** The first that is called Backlot. */
const FIRST = '0.2.0'
type Triple = [number, number, number]
export const triple = (v: string): Triple | null => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)
  return m && [+m[1], +m[2], +m[3]]
}
export function later(a: string, b: string) {
  const [p, q] = [triple(a) ?? [0, 0, 0], triple(b) ?? [0, 0, 0]],
    i = p.findIndex((n, k) => n !== q[k])
  return i >= 0 && p[i] > q[i]
}
/** Where package.json takes Backlot from, without the version. */
export function source(p: Project) {
  const file = p.at('package.json'),
    d = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {},
    spec: string = d.dependencies?.backlot ?? d.devDependencies?.backlot ?? '',
    [from] = spec.split('#')
  return from.startsWith('git+') ? from : SOURCE
}
/** Every version that was released, newest first. */
export async function released(from: string): Promise<string[]> {
  const r = await sh(['git', 'ls-remote', '--tags', '--refs', from.replace(/^git\+/, '')], process.cwd())
  if (r.code) throw new Error(`the versions could not be read: ${r.err.trim().split('\n').at(-1)}`)
  return (
    r.out
      .split('\n')
      .map((l) => l.split('refs/tags/')[1] ?? '')
      .filter(triple)
      .map((t) => t.replace(/^v/, ''))
      // the ones before had another name, and a game cannot go back to them by itself
      .filter((v) => !later(FIRST, v))
      .sort((a, b) => (later(a, b) ? -1 : 1))
  )
}
/** What CHANGELOG.md says about everything after `from`, up to `to`. */
export function news(text: string, from: string, to: string) {
  return text
    .split(/^(?=## )/m)
    .filter((part) => {
      const v = /^## (\d+\.\d+\.\d+)/.exec(part)?.[1]
      return v && later(v, from) && !later(v, to)
    })
    .join('')
    .trim()
}
const versions: Deed = {
  name: 'versions',
  about: 'The version of Backlot this game uses, and whether there is a newer one.',
  ...{ asks: {}, does: 'reads' },
  async run(p) {
    const all = await released(source(p)),
      newest = all[0] ?? VERSION,
      isNew = later(newest, VERSION)
    return {
      text: isNew
        ? `Backlot ${VERSION}, ${newest} is there: backlot update`
        : `Backlot ${VERSION} is the newest`,
      data: { now: VERSION, newest, isNew, all },
    }
  },
}
/** Puts the version into package.json and leaves everything else as it stands. */
export function point(text: string, from: string, to: string) {
  const d = JSON.parse(text),
    where = d.devDependencies?.backlot ? 'devDependencies' : 'dependencies'
  d[where] = { ...d[where], backlot: `${from}#v${to}` }
  return JSON.stringify(d, null, 2) + '\n'
}
const update: Deed = {
  name: 'update',
  about:
    'Takes this game to the newest Backlot, or to the version named, also an older one. Says what is new and checks the game afterwards.',
  asks: { to: { kind: 'string', about: 'Such as 0.2.0. Without it: the newest.' } },
  ...{ does: 'writes', slow: true },
  async run(p, { to }, say) {
    const from = source(p),
      all = await released(from),
      want = ((to as string) ?? all[0] ?? '').replace(/^v/, '')
    if (!all.includes(want))
      throw new Error(`there is no version ${want || 'yet'}. There are: ${all.join(', ') || 'none'}`)
    if (want === VERSION && !existsSync(join(BACKLOT, '.git')))
      return { text: `Backlot ${VERSION} is there already` }
    const file = p.at('package.json'),
      was = readFileSync(file, 'utf8')
    say(`from ${VERSION} to ${want}`)
    writeFileSync(file, point(was, from, want))
    await follow(from, p.root)
    const got = await sh([process.execPath, 'install'], p.root, say)
    if (got.code) {
      // back to what worked
      writeFileSync(file, was)
      throw new Error(`Backlot ${want} could not be installed, and nothing was changed:\n${got.err.trim()}`)
    }
    const home = p.at('node_modules/backlot'),
      log = join(home, 'CHANGELOG.md'),
      // the new one does the rest: it knows what it needs
      cli = join(home, 'cli.ts'),
      moved = await sh([process.execPath, cli, 'move', VERSION], p.root, say),
      good = await sh([process.execPath, cli, 'check'], p.root, say),
      bad = moved.code + good.code > 0,
      what = existsSync(log) ? news(readFileSync(log, 'utf8'), VERSION, want) : ''
    return {
      text: [
        `Backlot ${want}. ${bad ? `The game does not pass its check with it. To go back: backlot update ${VERSION}` : 'The game passes its check.'}`,
        what,
      ].join('\n\n'),
      bad,
    }
  },
}
export const VERSIONS = [versions, update]
