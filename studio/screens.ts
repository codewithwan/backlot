/** The screens of a game: which there are, how one gets there, and where each one leads. A game writes them into a JSON file that is named as
    `screens` in backlot.json. Only sorting here, and the script that goes the way: the engine and the page run the same one. */

/** What is done on the way, one after the other. */
export type Step =
  /** A button, by the words on it or its label. It is waited for. */
  | { press: string }
  /** A key by its code, such as KeyW, held for so many pictures. */
  | { key: string; for?: number }
  /** So many pictures, 60 are a second. */
  | { wait: number }
  /** Anything else, as JavaScript in the page of the game. */
  | { do: string }
export type Screen = {
  /** Small letters and dashes: it stands in the address, in cards of the plan and in the names of the pictures. */ id: string
  name: string
  /** What it is for, in a sentence. */ about?: string
  /** The way begins at this other screen. Without it: where the game starts. */ after?: string
  steps?: Step[]
  /** Pictures between the last step and the photo, 45 without it. */ wait?: number
  /** Saves the game begins with: a file of the game for every name. */ saves?: Record<string, string>
  /** Why no script gets there: a game has to be won first. It stands in the flow without a picture. */ byHand?: string
  /** Where it leads, and by what: the words of the button, or what happens. */ to?: {
    screen: string
    by: string
  }[]
}
export type Size = keyof typeof SIZES
/** A phone lying down, a small laptop, a laptop, a wide screen. */
export const SIZES = {
  '844x390': 'Phone',
  '1024x600': 'Small laptop',
  '1280x800': 'Laptop',
  '2560x1080': 'Wide',
} as const
/** The one that stands in the flow. */
export const FLOW: Size = '1280x800'
/** A screen as something that can be looked at or that a card is about. */
export const SCREEN = 'screen:'
export const screenOf = (what: string) => (what.startsWith(SCREEN) ? what.slice(SCREEN.length) : null)

/** What is not right with a list, in words for whoever wrote it. */
export function wrongIn(list: unknown): string[] {
  if (!Array.isArray(list)) return ['it has to be a list of screens: [{ "id": "menu", "name": "Menu" }]']
  const wrong: string[] = [],
    ids = list.map((s) => s?.id)
  list.forEach((s: Screen, i) => {
    const say = (words: string) => wrong.push(`${s?.id ?? `number ${i + 1}`}: ${words}`)
    if (!/^[a-z0-9][a-z0-9-]*$/.test(s?.id ?? '')) return say('an id is small letters, digits and dashes')
    if (ids.indexOf(s.id) !== i) say('there are two with this id')
    if (!s.name) say('it has no name')
    if (s.after && !ids.includes(s.after)) say(`"after" names "${s.after}", which is not there`)
    for (const t of s.to ?? []) if (!ids.includes(t.screen)) say(`leads to "${t.screen}", which is not there`)
    for (const q of s.steps ?? [])
      if (Object.keys(q).filter((k) => ['press', 'key', 'wait', 'do'].includes(k)).length !== 1)
        say(`a step is one of press, key, wait, do: ${JSON.stringify(q)}`)
    if (round(list, s)) say('its "after" leads back to itself')
  })
  return wrong
}
const by = (list: readonly Screen[], id?: string) => list.find((s) => s.id === id)
function round(list: readonly Screen[], s: Screen) {
  const been = new Set([s.id])
  for (let q = by(list, s.after); q; q = by(list, q.after)) {
    if (been.has(q.id)) return true
    been.add(q.id)
  }
  return false
}
/** Everything that is done from the start of the game until it is there. */
export function wayTo(list: readonly Screen[], s: Screen): Step[] {
  const before = by(list, s.after)
  return [...(before && !round(list, s) ? wayTo(list, before) : []), ...(s.steps ?? [])]
}
/** Saves of the screens on the way, the last one wins. */
export const savesOf = (list: readonly Screen[], s: Screen): Record<string, string> => ({
  ...(s.after && by(list, s.after) && !round(list, s) && savesOf(list, by(list, s.after)!)),
  ...s.saves,
})
export const inWords = (q: Step) =>
  'press' in q
    ? `Press “${q.press}”`
    : 'key' in q
      ? `Key ${q.key}${q.for ? `, held for ${(q.for / 60).toFixed(1)} s` : ''}`
      : 'wait' in q
        ? `Wait ${(q.wait / 60).toFixed(1)} s`
        : q.do

const FIRST = 30,
  GAP = 20
/** How many pictures the way takes when every button is there at once. */
export const lengthOf = (way: readonly Step[], wait = 45) =>
  FIRST + way.reduce((n, q) => n + ('wait' in q ? q.wait : GAP + ('key' in q ? (q.for ?? 4) : 0)), 0) + wait
/** Goes the way: `test(n)` is called before every picture. A button that is not there yet is waited for, `patience` pictures long. Says "way done"
    and `arrived` when it has. Needs `press` and `key`, see help.ts. */
export const wayScript = (way: readonly Step[], patience = 300) => `{
  const way = ${JSON.stringify(way)}
  globalThis.arrived = false
  let at = 0, next = ${FIRST}, late = 0, held = '', done = false
  const there = (words) => [...document.querySelectorAll('button')].some((b) => !b.disabled && (b.textContent || b.getAttribute('aria-label') || '').trim() === words)
  globalThis.test = (n) => {
    if (n < next || done) return
    if (held) key(held, false)
    held = ''
    const q = way[at]
    if (!q) return (done = globalThis.arrived = true), console.log('way done')
    if (q.press && !there(q.press) && late++ < ${patience}) {
      if (late === 1) console.log('waits for the button "' + q.press + '", there is: ' + [...document.querySelectorAll('button')].map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim()).join(', '))
      return
    }
    at++
    late = 0
    next = n + (q.wait || ${GAP} + (q.key ? q.for || 4 : 0))
    if (q.press) press(q.press)
    else if (q.key) key((held = q.key), true)
    else if (q.do) (0, eval)(q.do)
  }
}`

export type Arrow = {
  from: string
  to: string
  by: string[]
  /** It leads to where one came from. */ back: boolean
}
export type Flow = { at: Map<string, { col: number; row: number }>; cols: string[][]; arrows: Arrow[] }
/** Every way from one to another. What stands behind \`after\` leads there too, also when nobody wrote it down. */
function arrows(list: readonly Screen[]) {
  const all = new Map<string, Arrow>(),
    put = (from: string, to: string, by: string) => {
      const a = all.get(`${from} ${to}`) ?? { from, to, by: [], back: false }
      if (by && !a.by.includes(by)) a.by.push(by)
      all.set(`${from} ${to}`, a)
    }
  for (const s of list) for (const t of s.to ?? []) if (by(list, t.screen)) put(s.id, t.screen, t.by)
  for (const s of list) {
    const press = s.steps?.find((q) => 'press' in q)
    if (s.after && by(list, s.after) && !all.has(`${s.after} ${s.id}`))
      put(s.after, s.id, press ? press.press : '')
  }
  return [...all.values()]
}
/** Where each one stands: the start on the left, and everything one press further one column further. In a column they stand beside those they
    come from, so the arrows cross as little as can be. */
export function flow(list: readonly Screen[]): Flow {
  const ways = arrows(list),
    deep = new Map<string, number>(),
    starts = list.filter((s) => !s.after && !s.steps?.length),
    line = (starts.length ? starts : list.slice(0, 1)).map((s) => s.id)
  for (const id of line) deep.set(id, 0)
  const go = () => {
    for (let id = line.shift(); id; id = line.shift())
      for (const a of ways)
        if (a.from === id && !deep.has(a.to)) {
          deep.set(a.to, deep.get(id)! + 1)
          line.push(a.to)
        }
  }
  go()
  // whatever nothing leads to stands at the start as well
  for (const s of list)
    if (!deep.has(s.id)) {
      deep.set(s.id, 0)
      line.push(s.id)
      go()
    }
  const cols: string[][] = Array.from({ length: Math.max(0, ...deep.values()) + 1 }, () => []),
    at: Flow['at'] = new Map()
  for (const s of list) cols[deep.get(s.id)!]?.push(s.id)
  cols.forEach((ids, col) => {
    const pull = (id: string) => {
      const rows = ways
        .filter((a) => a.to === id && deep.get(a.from) === col - 1)
        .map((a) => at.get(a.from)!.row)
      return rows.length ? rows.reduce((n, r) => n + r, 0) / rows.length : 99
    }
    if (col) ids.sort((a, b) => pull(a) - pull(b))
    ids.forEach((id, row) => at.set(id, { col, row }))
  })
  for (const a of ways) a.back = deep.get(a.to)! <= deep.get(a.from)!
  return { at, cols, arrows: ways }
}
