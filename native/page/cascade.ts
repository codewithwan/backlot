/** Which rules are meant for an element, and what they add up to. */
import type { Element } from './element'
import { expand } from './expand'
import { type Room, holds, matches } from './match'
import type { Part, Selector, Set as Line, Sheet } from './sheet'
import { fill } from './values'

export type Words = Record<string, string>
type Entry = { on: Selector; set: Line[]; when: string | null; n: number }
/** Handed down to whatever is inside. */
const DOWN = [
  'color',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'white-space',
].concat([
  'text-wrap',
  '-webkit-text-stroke',
  'visibility',
  'pointer-events',
  'font-variant-numeric',
  'text-transform',
])
/** Names of classes and tags whose look follows from something other than themselves. */
type Keys = Set<string>
const keysOf = (p: Part, into: Keys) => {
  for (const c of p.cls) into.add('.' + c)
  if (p.tag) into.add(p.tag)
  if (p.id) into.add('#' + p.id)
  // ":is(button, .a):hover" goes for each of them
  for (const [name, inside] of p.is) if (name === 'is') for (const s of inside!) keysOf(s.parts.at(-1)!, into)
}
const PLACE = /child$|^empty$/

export class Cascade {
  private index = new Map<string, Entry[]>()
  private known = new Map<string, boolean>()
  room: Room = { w: 1280, h: 800, touch: false }
  /** Who may look different when the mouse is over it, when its neighbours change, and when something is in it. */
  hover: Keys = new Set()
  neighbours: Keys = new Set()
  hosts: Keys = new Set()
  /** Attributes that a rule asks for. */
  attrs = new Set<string>(['disabled'])
  constructor(private sheet: Sheet) {
    let n = 0
    for (const r of sheet.rules) for (const on of r.on) this.add({ on, set: r.set, when: r.when, n: n++ })
  }
  private add(e: Entry) {
    const p = e.on.parts.at(-1)!,
      key = p.cls.length ? '.' + p.cls[0] : p.id ? '#' + p.id : p.tag || '*',
      list = this.index.get(key)
    if (list) list.push(e)
    else this.index.set(key, [e])
    e.on.parts.forEach((q, i) => this.learn(q, e.on.ties[i + 1]))
  }
  private learn(p: Part, tie?: string) {
    for (const [k] of p.attr) this.attrs.add(k)
    if (tie === '+' || tie === '~') keysOf(p, this.neighbours)
    for (const [name, inside] of p.is) {
      if (name === 'hover' || name === 'active' || name.startsWith('focus')) keysOf(p, this.hover)
      if (PLACE.test(name)) keysOf(p, this.neighbours)
      if (name === 'has') keysOf(p, this.hosts)
      for (const s of inside ?? []) for (const q of s.parts) this.learn(q)
    }
  }
  frames(name: string) {
    return this.sheet.frames[name]
  }
  resize(r: Room) {
    this.room = r
    this.known.clear()
  }
  private open(when: string | null) {
    if (!when) return true
    let is = this.known.get(when)
    if (is === undefined) this.known.set(when, (is = holds(when, this.room)))
    return is
  }
  has(el: Element, keys: Keys) {
    if (keys.has(el.localName)) return true
    for (const c of el.classes) if (keys.has('.' + c)) return true
    return false
  }
  private lines(el: Element, of: string): Line[] {
    const found: Entry[] = [],
      look = (key: string) => {
        for (const e of this.index.get(key) ?? [])
          if (e.on.of === of && this.open(e.when) && matches(el, e.on)) found.push(e)
      }
    look('*')
    look(el.localName)
    if (el.id) look('#' + el.id)
    for (const c of el.classes) look('.' + c)
    found.sort((a, b) => a.on.weight - b.on.weight || a.n - b.n)
    const all = found.flatMap((e) => e.set)
    if (!of) for (const [k, v] of el.own) all.push([k, v, 0])
    const loud = all.filter((s) => s[2])
    return loud.length ? all.filter((s) => !s[2]).concat(loud) : all
  }
  /** Everything said about an element, short forms written out and names filled in. */
  words(el: Element, of: string, up: { words: Words; vars: Words } | null) {
    const lines = this.lines(el, of),
      words: Words = {}
    let vars = up?.vars ?? {}
    if (lines.some((l) => l[0].startsWith('--'))) {
      vars = Object.create(vars) as Words
      const above = up?.vars ?? {}
      // a name may be built from others of the same element
      const own: Words = Object.create(above) as Words
      for (const [k, v] of lines) if (k.startsWith('--')) own[k] = v
      for (const k of Object.keys(own)) vars[k] = fill(own[k].replaceAll(`var(${k}`, `var(${k}-above`), own)
    }
    for (const k of DOWN) if (up?.words[k] !== undefined) words[k] = up.words[k]
    for (const [k, v] of lines) {
      if (k.startsWith('--')) continue
      for (const [name, value] of expand(k, v.includes('var(') ? fill(v, vars) : v))
        if (value === 'inherit') words[name] = up?.words[name] ?? ''
        else words[name] = value
    }
    return { words, vars }
  }
}
