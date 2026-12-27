/** Walks through a game without a window, at four window sizes: does it start, does it draw, does anything complain. A game may bring a script that
    presses every button (`walk` in backlot.json), and prints "walk done" at its end. */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fill } from './bundle'
import { engine } from './engine'
import { HELP } from '../studio/help'
import { start } from './look'
import type { Project, Walk } from './project'

/** A computer, a small laptop, a phone lying down, a wide screen. */
export const SIZES = ['1280x800', '1024x600', '844x390', '2560x1080']
const PLAIN: Walk = { script: '', frames: 240 }

/** What is different about a picture, in steps of 255: on the whole, and where it is worst. Things that live may stand a little elsewhere. */
export function unlike(a: string, b: string): string {
  const read = (t: string) => t.match(/../g)!.map((x) => parseInt(x, 16)),
    [p, q] = [read(a), read(b)],
    d = p.map((x, i) => Math.abs(x - q[i])),
    mean = d.reduce((s, x) => s + x, 0) / d.length,
    most = Math.max(...d)
  return p.length !== q.length || mean > 6 || most > 60
    ? `the picture looks different: ${mean.toFixed(1)} on the whole, ${most} at most`
    : ''
}
export type Walked = { size: string; wrong: string[]; numbers: string; picture: string }
type How = { keep?: boolean; window?: boolean }
type Trip = {
  p: Project
  w: Walk
  exe: string
  game: string
  assets: string
  script: string
  how: How
  seen: Seen
}
type Seen = Record<string, string>

async function one({ p, w, exe, game, assets, script, how, seen }: Trip, size: string): Promise<Walked> {
  const own = join(p.out, 'check', size),
    picture = join(own, 'last.png')
  rmSync(own, { recursive: true, force: true })
  mkdirSync(own, { recursive: true })
  for (const [name, from] of Object.entries(w.saves ?? {}))
    writeFileSync(join(own, `${name}.json`), readFileSync(p.at(from)))
  const words = ['--game', game, '--assets', assets, '--saves', own, '--test', script]
  if (!how.window) words.push('--size', size, '--frames', `${w.frames}`, '--shot', picture)
  const { out, err, code } = await start(exe, words),
    lines = out.split('\n'),
    wrong = [
      ...lines.filter((l) => /wrong:|Error|cannot read|no such/i.test(l)),
      ...err.split('\n').filter(Boolean),
    ],
    now = /^seen: (\w+)/m.exec(out)?.[1]
  if (w.script && !out.includes('walk done')) wrong.push('it stopped half way')
  if (now && how.keep) seen[size] = now
  else if (now && seen[size] && unlike(now, seen[size])) wrong.push(unlike(now, seen[size]))
  if (code && !wrong.length) wrong.push('it crashed')
  return { size, wrong, picture, numbers: lines.find((l) => l.startsWith('script')) ?? 'no numbers' }
}
/** `game` = the packed script, sealed or not. `window` = in a real window, with sound. */
export async function walk(p: Project, game: string, how: How = {}): Promise<Walked[]> {
  const w = p.s.walk ?? PLAIN,
    file = w.seen ? p.at(w.seen) : '',
    seen: Seen = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {},
    script = join(p.out, 'check/walk.js'),
    assets = join(p.out, 'check/assets'),
    sizes = w.sizes ?? SIZES,
    all: Walked[] = []
  mkdirSync(join(p.out, 'check'), { recursive: true })
  writeFileSync(script, HELP + (w.script ? readFileSync(p.at(w.script), 'utf8') : ''))
  // what the finished app has, and not a file more: a picture that is left out by mistake is missed here and not by a player
  rmSync(assets, { recursive: true, force: true })
  fill(p, assets, [p.assets])
  const trip = { p, w, exe: await engine(), game, assets, script, how, seen }
  if (how.window) return [await one(trip, 'window')]
  // two at a time: a computer without a real graphics card has enough to do with that
  for (let i = 0; i < sizes.length; i += 2)
    all.push(...(await Promise.all(sizes.slice(i, i + 2).map((s) => one(trip, s)))))
  if (how.keep && file) writeFileSync(file, JSON.stringify(seen, null, 1) + '\n')
  return all
}
/** What the last walk left behind. */
export const pictures = (p: Project) =>
  (p.s.walk?.sizes ?? SIZES)
    .map((size) => ({ size, file: join(p.out, 'check', size, 'last.png') }))
    .filter((q) => existsSync(q.file))
    .map((q) => ({ ...q, at: statSync(q.file).mtimeMs }))
export const tell = (l: Walked[]) =>
  l
    .map((w) => `${w.size}: ${w.wrong.length ? `\n  ${w.wrong.join('\n  ')}` : 'ok'}  (${w.numbers})`)
    .join('\n')
