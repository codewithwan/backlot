/** The pictures of Tarkam Football in README.md, taken anew: `bun docs/pictures/make.ts`, or some of them, `bun docs/pictures/make.ts goal plan`.
    A match plays by itself in the real engine, and its Studio is opened. No window appears. Needs Chrome, and `img2webp` and `cwebp` of WebP. */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { engine } from '../../build/engine'
import { start } from '../../build/look'
import { pack } from '../../build/pack'
import { project } from '../../build/project'
import { sh } from '../../deeds/deed'
import { browser, wait } from '../../lens/chrome'
import { HELP } from '../../studio/help'
import { serve } from '../../studio/server/serve'

const only = process.argv.slice(2),
  wanted = (name: string) => !only.length || only.includes(name),
  tmp = mkdtempSync(join(tmpdir(), 'backlot-tarkam-')),
  game = project(join(import.meta.dirname, '../../examples/tarkam-football')),
  js = join(tmp, 'game/game.js')
/** Always the same match, or the goal would be somewhere else every time. */
const DICE = 'let s = 39595; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;'
/** Buttons by the picture they are pressed in, and the pictures that are kept: from, to, one of how many, how wide. */
type Scene = { press: Record<number, string>; keep: [from: number, to: number, each: number, wide: number] }
const sky = (words: string, wear: string, at: number): Scene => ({
  press: { 30: 'Play', 40: 'Next', 50: words, 55: wear, 60: 'Watch' },
  keep: [at, at, 1, 1000],
})
const SCENES: Record<string, Scene> = {
  goal: { press: { 30: 'Watch' }, keep: [1440, 1800, 4, 800] },
  players: { press: { 30: 'Play' }, keep: [240, 240, 1, 1000] },
  setup: { press: { 30: 'Play', 60: 'Next' }, keep: [240, 240, 1, 1000] },
  afternoon: sky('Afternoon', 'Team kit', 750),
  rain: sky('Rain', 'Own clothes', 1050),
  dusk: sky('Dusk', 'Team kit', 750),
}
const STUDIO: Record<string, [place: string, secs: number]> = {
  check: ['check/five-against-five', 6],
  things: ['things/ujang/dribble', 6],
  film: ['film/ujang/overhead', 14],
  plan: ['plan', 4],
  screens: ['screens', 5],
}
async function run(words: string[]) {
  const r = await sh(words, tmp)
  if (r.code) throw new Error(`${words[0]}\n${r.err}`)
}
async function scene(name: string, { press, keep: [from, to, each, wide] }: Scene) {
  const dir = join(tmp, name),
    out = join(import.meta.dirname, `tarkam-${name}.webp`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'script.js'),
    `${HELP}${DICE}const all = ${JSON.stringify(press)}
globalThis.test = (n) => {
  if (all[n]) press(all[n])
  if (n >= ${from} && n <= ${to} && n % ${each} === 0) engine.screen.photo('p' + String(n).padStart(5, '0'), '', true, ${wide}, false, 1)
}`,
  )
  const words = [
      '--game',
      js,
      '--assets',
      game.assets,
      '--saves',
      dir,
      '--size',
      '1280x720',
      '--shot',
      join(dir, 'end.png'),
    ],
    r = await start(await engine(), [...words, '--frames', `${to + 5}`, '--test', join(dir, 'script.js')])
  if (r.code) throw new Error(`${name}\n${r.out}${r.err}`)
  const photos = readdirSync(join(dir, 'photos'))
    .filter((f) => f.endsWith('.png'))
    .sort()
    .map((f) => join(dir, 'photos', f))
  if (photos.length > 1)
    await run(['img2webp', '-loop', '0', '-d', '66', '-lossy', '-q', '72', '-m', '6', ...photos, '-o', out])
  else await run(['cwebp', '-quiet', '-q', '86', photos[0], '-o', out])
  console.log(`tarkam-${name}.webp`)
}
async function studio(names: string[]) {
  if (names.includes('screens')) {
    const r = await sh(
      [process.execPath, join(import.meta.dirname, '../../cli.ts'), 'screens_look'],
      game.root,
    )
    if (r.code) throw new Error(`screens_look\n${r.out}${r.err}`)
  }
  const s = await serve(game, { port: 5300 + (process.pid % 600), strict: true }),
    b = await browser(1440, 860)
  try {
    for (const name of names) {
      const [place, secs] = STUDIO[name],
        png = join(tmp, `${name}.png`)
      await b.go('about:blank')
      await b.go(`${s.url}/studio#${place}`)
      await wait(secs * 1000)
      await Bun.write(png, await b.shot())
      await run(['cwebp', '-quiet', '-q', '86', png, '-o', join(import.meta.dirname, `tarkam-${name}.webp`)])
      console.log(`tarkam-${name}.webp`)
    }
  } finally {
    await b.close()
    await s.stop()
  }
}
try {
  const scenes = Object.entries(SCENES).filter(([n]) => wanted(n)),
    rooms = Object.keys(STUDIO).filter(wanted)
  if (scenes.length) await pack(game, js)
  await Promise.all(scenes.map(([n, s]) => scene(n, s)))
  if (rooms.length) await studio(rooms)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(0)
