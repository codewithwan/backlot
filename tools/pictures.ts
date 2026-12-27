/** The pictures in README.md and docs/, taken anew: a game from the template is played in the real engine, and its Studio is opened. No window appears.
    bun run pictures [names]. Needs a Mac, because `sips` makes them small. */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { look } from '../build/look'
import { make } from '../build/new'
import { BACKLOT, project } from '../build/project'
import { sh } from '../deeds/deed'
import { browser, wait } from '../lens/chrome'
import { serve } from '../studio/server/serve'

const OUT = join(BACKLOT, 'docs/pictures'),
  only = process.argv.slice(2),
  wanted = (name: string) => !only.length || only.includes(name),
  tmp = mkdtempSync(join(tmpdir(), 'backlot-pictures-')),
  island = join(tmp, 'island')
const PLAY = `globalThis.test = (n) => {
  if (n === 20) press('Play')
  for (const [k, from, to] of [['KeyS', 40, 130], ['KeyD', 131, 190], ['KeyW', 200, 400]])
    if (n === from || n === to) key(k, n === from)
}`
/** What was wanted, and what it is about. */
const WISHES = [
  [
    'Water that mirrors the island',
    'the sea should be like a mirror, with the sky and the trees in it',
    'ground',
  ],
  ['Taking a crystal feels good', 'when i take one it has to feel great, with a sound', 'crystal/take'],
  ['The robot runs softer', 'it runs so stiff, the arms do not move', 'robot/run'],
]
/** A few days of work on it, so the Studio has something to show. */
const WORK = [
  ['git', 'add', '-A'],
  ['git', 'commit', '-qm', 'feat: an island, a robot and twelve crystals'],
  ['backlot', 'set_value', 'robot.jump', '10'],
  ['git', 'commit', '-qam', 'feat(robot): it jumps higher'],
  ['backlot', 'set_value', 'camera.far', '9.5'],
  ['git', 'commit', '-qam', 'fix(camera): the island fits into the picture'],
  ...WISHES.map(([title, words, about]) => [
    ...['backlot', 'plan_add', '--title', title, '--words', words, '--about', about],
    ...['--column', 'doing'],
  ]),
  ...[
    ['Water that mirrors the island', 'Sky and trees show in the sea. Is it too much, or right?', 'play'],
    ['Crystals', 'How they shoot up when they are taken.', 'crystal/take,crystal/float'],
    [
      'The robot runs',
      'It leans into the turn, and its arms swing wider. Look at the feet: they should not slide.',
      'robot/run,play',
    ],
  ].map(([title, note, at], i) => [
    ...['backlot', 'review_show', '--title', title, '--note', note, '--look', at],
    ...['--card', WISHES[i][0].toLowerCase().replaceAll(' ', '-')],
  ]),
  ['backlot', 'review_say', '--id', 'crystals', '--state', 'good'],
  [
    'backlot',
    'review_say',
    '--id',
    'water-that-mirrors-the-island',
    '--state',
    'again',
    '--words',
    'too blue',
  ],
  ['backlot', 'plan_note', 'the-robot-runs-softer', 'The arms have a speed of their own now.'],
  ...[
    ['a pause button', 'next', 'screen:play'],
    ['the first screen is too plain', 'next', 'screen:begin'],
    ['rain in the afternoon, and puddles', 'ideas', 'island'],
    ['a second island behind the first one', 'ideas', 'island'],
  ].map(([words, column, about]) => [
    ...['backlot', 'plan_add', '--words', words, '--column', column, '--about', about],
  ]),
  ['git', 'add', '-A'],
  ['git', 'commit', '-qm', 'chore: three things to look at'],
  ['backlot', 'set_value', 'island.trees', '18'],
  ['backlot', 'screens_look'],
]
const STUDIO: [name: string, place: string, secs: number][] = [
  ['check', 'check/the-robot-runs', 4],
  ['things', 'things/robot/jump', 4],
  ['film', 'film/robot/run', 9],
  ['git', 'git', 3],
  ['plan', 'plan', 3],
  ['screens', 'screens', 3],
]
async function keep(png: string, name: string, wide: number) {
  const to = join(OUT, `${name}.jpg`),
    r = await sh(
      [
        'sips',
        '-s',
        'format',
        'jpeg',
        '-s',
        'formatOptions',
        '86',
        '--resampleWidth',
        `${wide}`,
        png,
        '--out',
        to,
      ],
      tmp,
    )
  if (r.code) throw new Error(r.err)
  console.log(`docs/pictures/${name}.jpg`)
}
async function studio() {
  const own = STUDIO.filter(([n]) => wanted(n))
  if (!own.length) return
  for (const [cmd, ...rest] of WORK) {
    const r = await sh(
      cmd === 'backlot' ? [process.execPath, join(BACKLOT, 'cli.ts'), ...rest] : [cmd, ...rest],
      island,
    )
    if (r.code) throw new Error(`${cmd} ${rest.join(' ')}\n${r.out}${r.err}`)
  }
  const s = await serve(project(island), { port: 5300 + (process.pid % 600), strict: true }),
    b = await browser(1440, 860)
  try {
    for (const [name, place, secs] of own) {
      await b.go('about:blank')
      await b.go(`${s.url}/studio#${place}`)
      await wait(secs * 1000)
      const png = join(tmp, `${name}.png`)
      await Bun.write(png, await b.shot())
      await keep(png, name, 1440)
    }
  } finally {
    await b.close()
    await s.stop()
  }
}
mkdirSync(OUT, { recursive: true })
try {
  await make([island, 'Island'])
  if (wanted('game'))
    await keep(
      (await look(project(island), { script: PLAY, frames: 262, size: '1600x900' })).file,
      'game',
      1600,
    )
  if (wanted('gallery'))
    await keep(
      (await look(project(join(BACKLOT, 'examples/gallery')), { size: '1600x900' })).file,
      'gallery',
      1600,
    )
  await studio()
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(0)
