#!/usr/bin/env bun
/** The command `backlot`. Everything in deeds/ can be called by its name; what stands here itself needs a window or stays open. */
import { dev } from './build/dev'
import { engine } from './build/engine'
import { project, BACKLOT, VERSION } from './build/project'
import { DEEDS, deed, doIt } from './deeds/all'
import type { Deed, Words } from './deeds/deed'

const [what = 'help', ...rest] = process.argv.slice(2)
/** `film hero --secs 2 --real` becomes { id: 'hero', secs: 2, real: true }. */
export function read(d: Deed, words: string[]): Words {
  const q: Words = {},
    names = Object.keys(d.asks),
    free: string[] = []
  const value = (k: string, v: string) => {
    const kind = d.asks[k]?.kind
    if (kind === 'number') return Number(v)
    if (kind === 'strings') return v.split(',').filter(Boolean)
    if (kind !== 'any') return v
    try {
      return JSON.parse(v)
    } catch {
      return v
    }
  }
  for (let i = 0; i < words.length; i++) {
    const k = /^--([\w-]+)$/.exec(words[i])?.[1]
    if (!k) free.push(words[i])
    else if (!d.asks[k]) throw new Error(`${d.name} knows no --${k}`)
    else if (d.asks[k].kind === 'boolean') q[k] = true
    else q[k] = value(k, words[++i] ?? '')
  }
  // words without a name go to the first questions that are still open, a list takes them all
  for (const k of names.filter((n) => q[n] === undefined && d.asks[n].kind !== 'boolean')) {
    if (!free.length) break
    q[k] = d.asks[k].kind === 'strings' ? free.splice(0) : value(k, free.shift()!)
  }
  if (free.length) throw new Error(`${d.name} does not know what to do with "${free.join(' ')}"`)
  return q
}
const port = () => {
  const i = rest.indexOf('--port')
  return i < 0 ? undefined : Number(rest[i + 1])
}
/** Claude Code says in every terminal it opens that it is there. */
const who = () => (process.env.CLAUDECODE ? 'claude' : 'person')
const OWN: Record<string, [about: string, run: () => Promise<unknown> | unknown]> = {
  new: [
    '<folder> ["Name of the game"] [--from <folder of a game>]: makes a new game, also out of another one',
    async () => (await import('./build/new')).make(rest),
  ],
  studio: [
    'the Studio, in the browser',
    async () => {
      const { serve } = await import('./studio/server/serve'),
        { url } = await serve(project(), { port: port() })
      console.log(`Studio:   ${url}/studio\nThe game: ${url}/`)
    },
  ],
  dev: [
    'the game in a window of the real engine; every change plays in it at once',
    async () => process.exit(await dev(project())),
  ],
  mcp: [
    '[folder of the game]: for an AI, see docs/MCP.md',
    async () => (await import('./mcp')).serve(rest[0] && project(rest[0]).root),
  ],
  lens: [
    'everything Lens can do, see docs/LENS.md',
    async () => {
      const p = Bun.spawn([process.execPath, `${BACKLOT}/lens/cli.ts`, ...rest], {
        stdio: ['inherit', 'inherit', 'inherit'],
      })
      process.exit(await p.exited)
    },
  ],
  engine: [
    'fetches or builds the engine, and says where it is',
    async () => console.log(await engine(console.log)),
  ],
}
/** Used by our own programs. */
const HIDDEN: Record<string, () => Promise<unknown>> = {
  serve: async () => (await import('./studio/server/serve')).serve(project(), { port: port(), strict: true }),
  move: async () => (await import('./build/move')).move(project(), rest[0]),
}
function help() {
  const line = (n: string, about: string) => console.log(`  ${n.padEnd(12)} ${about}`)
  console.log(`Backlot ${VERSION}\n`)
  for (const [n, [about]] of Object.entries(OWN)) line(n, about)
  console.log('')
  for (const d of DEEDS) line(d.name, d.about.split(/(?<=\.) /)[0])
}
async function main() {
  if (what === '--version' || what === '-v') return console.log(VERSION)
  if (OWN[what]) return OWN[what][1]()
  if (HIDDEN[what]) return HIDDEN[what]()
  const d = deed(what)
  if (!d) {
    help()
    if (!['help', '--help', '-h'].includes(what)) throw new Error(`\nthere is no "backlot ${what}"`)
    return
  }
  const a = await doIt(project(), what, read(d, rest), (l) => console.log(l), who())
  console.log(a.text)
  process.exit(a.bad ? 1 : 0)
}
if (import.meta.main)
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
