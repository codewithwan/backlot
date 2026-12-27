/** Pictures of every screen of a game, from the real engine and without a window: the way there is gone each time from the start. */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { HELP } from '../studio/help'
import { faultsIn, TELL } from '../studio/measure'
import { lengthOf, savesOf, type Screen, SIZES, wayScript, wayTo, wrongIn } from '../studio/screens'
import { engine } from './engine'
import { start } from './look'
import { pack } from './pack'
import type { Project } from './project'

/** `wrong` = it could not be shown, `faults` = it is there, and something about it is not good. */
export type Shot = { screen: string; size: string; file: string; wrong: string; faults: string[] }
/** Read anew every time, so that a list which is being written shows at once. */
export function readScreens(p: Project): { screens: Screen[]; wrong: string[] } {
  if (!p.s.screens) return { screens: [], wrong: [] }
  try {
    const screens = JSON.parse(readFileSync(p.at(p.s.screens), 'utf8')) as Screen[],
      wrong = wrongIn(screens)
    return { screens: Array.isArray(screens) ? screens.filter((s) => s?.id && s.name) : [], wrong }
  } catch (e) {
    return { screens: [], wrong: [`${p.s.screens}: ${e instanceof Error ? e.message : e}`] }
  }
}
const home = (p: Project) => join(p.out, 'screens')
const fileOf = (p: Project, id: string, size: string) => join(home(p), id, `${size}.png`)
export type Taken = { screen: string; size: string; file: string; at: number }
export const taken = (p: Project, screens: readonly Screen[]): Taken[] =>
  screens.flatMap(({ id }) =>
    Object.keys(SIZES).flatMap((size) => {
      const file = fileOf(p, id, size),
        at = statSync(file, { throwIfNoEntry: false })?.mtimeMs
      return at ? [{ screen: id, size, file, at }] : []
    }),
  )
/** When something the player sees was changed last: a picture from before that may be old. */
export function changed(p: Project): number {
  const newest = (dir: string): number =>
    !existsSync(dir)
      ? 0
      : readdirSync(dir, { withFileTypes: true }).reduce((n, e) => {
          if (e.name.startsWith('.') || e.name === 'node_modules') return n
          const at = join(dir, e.name)
          return Math.max(n, e.isDirectory() ? newest(at) : statSync(at).mtimeMs)
        }, 0)
  return Math.max(newest(dirname(p.at(p.s.app ?? p.s.entry ?? 'src/App.tsx'))), newest(p.assets))
}
type Trip = { p: Project; exe: string; game: string; all: Screen[] }
async function one({ p, exe, game, all }: Trip, s: Screen, size: string): Promise<Shot> {
  const file = fileOf(p, s.id, size),
    own = join(home(p), s.id, size),
    fresh = join(own, 'new.png'),
    script = join(own, 'way.js'),
    way = wayTo(all, s)
  rmSync(own, { recursive: true, force: true })
  mkdirSync(join(own, 'saves'), { recursive: true })
  for (const [name, from] of Object.entries(savesOf(all, s)))
    writeFileSync(join(own, 'saves', `${name}.json`), readFileSync(p.at(from)))
  writeFileSync(script, HELP + wayScript(way) + TELL)
  const { out, err, code } = await start(exe, [
      ...['--game', game, '--assets', p.assets, '--saves', join(own, 'saves'), '--test', script],
      ...['--size', size, '--frames', `${lengthOf(way, s.wait)}`, '--shot', fresh],
    ]),
    waits = /^.*waits for the button.*$/m.exec(out)?.[0],
    wrong = code || err.trim() ? `${err}${code ? out : ''}`.trim() || 'it crashed' : ''
  // the last picture that was good stays until there is a better one
  if (!code && existsSync(fresh)) renameSync(fresh, file)
  rmSync(own, { recursive: true, force: true })
  return {
    ...{ screen: s.id, size, file, faults: faultsIn(out) },
    wrong: wrong || (out.includes('way done') ? '' : `it did not get there${waits ? `: it ${waits}` : ''}`),
  }
}
/** Two at a time, as the walk does. */
export async function shoot(
  p: Project,
  { ids, sizes }: { ids?: string[]; sizes?: string[] },
  say: (line: string) => void,
): Promise<Shot[]> {
  const { screens: all, wrong } = readScreens(p)
  if (wrong.length) throw new Error(wrong.join('\n'))
  if (!all.length) throw new Error('this game names no screens yet: see docs/STUDIO.md, Screens')
  const no = [
    ...(ids ?? []).filter((id) => !all.some((s) => s.id === id)),
    ...(sizes ?? []).filter((s) => !/^\d{2,4}x\d{2,4}$/.test(s)),
  ]
  if (no.length)
    throw new Error(`"${no[0]}" is no screen and no size. Screens: ${all.map((s) => s.id).join(', ')}`)
  const game = join(home(p), 'game/game.js'),
    jobs = all
      .filter((s) => !s.byHand && (!ids?.length || ids.includes(s.id)))
      .flatMap((s) => (sizes?.length ? sizes : Object.keys(SIZES)).map((size) => [s, size] as const)),
    done: Shot[] = []
  if (!jobs.length) throw new Error('only somebody who plays gets there: see `byHand` in the list')
  say('packing the game')
  await pack(p, game)
  const trip = { p, exe: await engine(), game, all },
    line = [...jobs]
  const work = async () => {
    for (let job = line.shift(); job; job = line.shift()) {
      const shot = await one(trip, ...job)
      done.push(shot)
      say(
        `${done.length} of ${jobs.length}: ${shot.screen} at ${shot.size}${shot.wrong && `, ${shot.wrong}`}${shot.faults.length ? `, ${shot.faults.length} to mend` : ''}`,
      )
    }
  }
  await Promise.all([work(), work()])
  return done
}
