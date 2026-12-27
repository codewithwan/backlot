/** The screens of a game: the way to each, how they stand beside each other, and what is wrong with a list. */
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BACKLOT } from '../build/project'
import { HELP } from '../studio/help'
import { flow, lengthOf, savesOf, type Screen, type Step, wayScript, wayTo, wrongIn } from '../studio/screens'

const LIST: Screen[] = [
  {
    id: 'menu',
    name: 'Menu',
    to: [
      { screen: 'shop', by: 'Shop' },
      { screen: 'play', by: 'Play' },
    ],
    saves: { a: '1' },
  },
  {
    id: 'play',
    name: 'Playing',
    after: 'menu',
    steps: [{ press: 'Play' }, { wait: 60 }],
    to: [{ screen: 'menu', by: 'Leave' }],
  },
  {
    id: 'pause',
    name: 'Pause',
    after: 'play',
    steps: [{ key: 'Escape' }],
    to: [{ screen: 'play', by: 'Go on' }],
    saves: { a: '2' },
  },
  {
    id: 'shop',
    name: 'Shop',
    after: 'menu',
    steps: [{ press: 'Shop' }],
    to: [{ screen: 'menu', by: 'Back' }],
  },
]
test('the way to a screen begins at the start of the game', () => {
  expect(wayTo(LIST, LIST[2])).toEqual([{ press: 'Play' }, { wait: 60 }, { key: 'Escape' }])
  expect(savesOf(LIST, LIST[2])).toEqual({ a: '2' })
  expect(lengthOf(wayTo(LIST, LIST[2]))).toBe(30 + 20 + 60 + 24 + 45)
})
test('they stand one press apart, and ways back are known', () => {
  const f = flow(LIST)
  expect(f.cols).toEqual([['menu'], ['play', 'shop'], ['pause']])
  expect(f.arrows.filter((a) => a.back).map((a) => `${a.from} ${a.by} ${a.to}`)).toEqual([
    ...['play Leave menu', 'pause Go on play', 'shop Back menu'],
  ])
  // nobody wrote down how one gets from play to pause: the way says it
  expect(f.arrows.some((a) => a.from === 'play' && a.to === 'pause' && !a.back)).toBe(true)
  expect(flow([])).toEqual({ at: new Map(), cols: [[]], arrows: [] })
})
test('a list that cannot be right says where', () => {
  expect(wrongIn(LIST)).toEqual([])
  expect(wrongIn({})).toHaveLength(1)
  const wrong = wrongIn([
    { id: 'A b', name: 'x' },
    { id: 'a', name: 'A', after: 'b', to: [{ screen: 'c', by: '' }], steps: [{ press: 'x', wait: 3 }] },
    { id: 'b', name: 'B', after: 'a' },
  ]).join('\n')
  for (const w of ['small letters', 'leads to "c"', 'a step is one of', 'leads back to itself'])
    expect(wrong).toContain(w)
})
/** The page is played with a stand-in: only its buttons and keys matter here. */
function go(way: Step[], pictures: number, shows: (n: number) => string[], patience?: number) {
  const did: string[] = []
  let n = 0
  const page = {
    querySelectorAll: () => shows(n).map((t) => ({ textContent: t, click: () => did.push(`${n} ${t}`) })),
  }
  const g = { test: (_: number) => {} } as Record<string, unknown> & { test: (n: number) => void }
  new Function(
    'globalThis',
    'document',
    'input',
    'console',
    `const press = (...a) => globalThis.press(...a), key = (...a) => globalThis.key(...a);${HELP}${wayScript(way, patience)}`,
  )(g, page, (_: string, code: string, down: boolean) => did.push(`${n} ${code} ${down ? 'down' : 'up'}`), {
    log: (s: string) => did.push(s),
  })
  for (; n < pictures; n++) g.test(n)
  return did
}
test('the script waits for its button, holds keys, and says when it is there', () => {
  const way: Step[] = [{ press: 'Play' }, { key: 'KeyW', for: 30 }]
  expect(go(way, lengthOf(way), () => ['Play'])).toEqual([
    '30 Play',
    '50 KeyW down',
    '100 KeyW up',
    'way done',
  ])
  expect(go(way, 200, (n) => (n < 70 ? ['Shop'] : ['Play'])).slice(0, 2)).toEqual([
    ...['waits for the button "Play", there is: Shop', '70 Play'],
  ])
  expect(() => go(way, 200, () => ['Shop'], 10)).toThrow('no button "Play", only: Shop')
})
test('the template shows its screens', () => {
  const read = (f: string) => JSON.parse(readFileSync(join(BACKLOT, 'template', f), 'utf8'))
  expect(wrongIn(read(read('backlot.json').screens))).toEqual([])
})
