/** Things that move by themselves: animations with their steps, and changes that take a moment. All of it works on the painted numbers. */
import type { Words } from './cascade'
import type { Look } from './look'
import { AT, turned } from './paint'
import { type Frames, split } from './sheet'
import { fill } from './values'

type Ease = (t: number) => number
const EASES: Record<string, [number, number, number, number]> = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
}
const known = new Map<string, Ease>()
/** The curve of a browser: finds how far along x is, then says how high it is there. */
export function ease(v: string): Ease {
  let f = known.get(v)
  if (f) return f
  const q = EASES[v] ?? /^cubic-bezier\((.*)\)$/.exec(v)?.[1].split(',').map(Number)
  if (!q) f = (t) => t
  else {
    const at = (a: number, b: number, t: number) =>
      ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
    f = (x) => {
      if (x <= 0 || x >= 1) return Math.min(1, Math.max(0, x))
      let lo = 0,
        hi = 1
      for (let i = 0; i < 18; i++) {
        const m = (lo + hi) / 2
        if (at(q[0], q[2], m) < x) lo = m
        else hi = m
      }
      return at(q[1], q[3], lo)
    }
  }
  known.set(v, f)
  return f
}
/** Which painted numbers belong to a property: [first, how many]. */
const PARTS: Record<string, [number, number][]> = {
  opacity: [[AT.pivot + 2, 1]],
  transform: [[AT.matrix, 8]],
  background: [
    [AT.fill, 4],
    [AT.fill2, 4],
  ],
  'border-color': [[AT.edge, 4]],
}
type Track = { at: number; n: number; keys: [when: number, value: ArrayLike<number>][] }
type Times = {
  secs: number
  wait: number
  curve: Ease
  rounds: number
  back: boolean
  name: string
  before: boolean
  after: boolean
}
const seconds = (v: string) => parseFloat(v) * (v.endsWith('ms') ? 0.001 : 1),
  TIME = /^-?[\d.]+m?s$/

function times(v: string): Times {
  const t: Times = {
    secs: 0,
    wait: 0,
    curve: ease('ease'),
    rounds: 1,
    back: false,
    name: '',
    before: false,
    after: false,
  }
  let seen = 0
  for (const w of split(v, ' '))
    if (TIME.test(w)) {
      if (seen++) t.wait = seconds(w)
      else t.secs = seconds(w)
    } else if (EASES[w] || w === 'linear' || w.startsWith('cubic')) t.curve = ease(w)
    else if (w === 'infinite') t.rounds = Infinity
    else if (/^[\d.]+$/.test(w)) t.rounds = +w
    else if (w === 'alternate') t.back = true
    else if (w === 'both') t.before = t.after = true
    else if (w === 'forwards') t.after = true
    else if (w === 'backwards') t.before = true
    else if (w !== 'normal' && w !== 'none') t.name = w
  return t
}
/** Every property has steps of its own: one that is not named in a step passes through it. */
function tracks(frames: Frames, l: Look): Track[] {
  const out: Track[] = []
  for (const k of ['opacity', 'transform']) {
    const [[at, n]] = PARTS[k],
      own = l.paint.slice(at, at + n),
      keys: Track['keys'] = []
    for (const [when, set] of frames) {
      const said = set.filter((s) => s[0] === k).at(-1)
      if (said) keys.push([when, k === 'opacity' ? [+said[1]] : turned(fill(said[1], l.vars), l.rule)])
    }
    if (!keys.length) continue
    if (keys[0][0] > 0) keys.unshift([0, own])
    if (keys.at(-1)![0] < 1) keys.push([1, own])
    out.push({ at, n, keys })
  }
  return out
}
/** One animation of one element. */
export class Play {
  private how: Times
  private list: Track[] = []
  /** It has arrived, and nothing has to be written again. */
  done = false
  constructor(
    readonly said: string,
    private start: number,
  ) {
    this.how = times(said)
  }
  get name() {
    return this.how.name
  }
  set(frames: Frames | undefined, l: Look) {
    const own = l.words['animation-duration']
    if (own) this.how.secs = seconds(own)
    this.list = frames ? tracks(frames, l) : []
  }
  /** Writes how it stands now. False = it is over, and leaves nothing behind. */
  put(now: number, to: Float32Array): boolean {
    const { secs, wait, curve, rounds, back, before, after } = this.how,
      t = (now - this.start) / 1000 - wait
    if (t < 0 && !before) return true
    const n = Math.max(0, t / (secs || 1e-6)),
      done = n >= rounds
    if (done && !after) return false
    let k = done ? 1 : n % 1
    if (back && Math.floor(done ? rounds - 1 : n) % 2) k = 1 - k
    for (const { at, n: many, keys } of this.list) {
      let i = 1
      while (i < keys.length - 1 && keys[i][0] <= k) i++
      const [a, from] = keys[i - 1],
        [b, till] = keys[i],
        e = curve((k - a) / (b - a || 1))
      for (let j = 0; j < many; j++) to[at + j] = from[j] + (till[j] - from[j]) * e
    }
    return true
  }
  /** Stands still from now on. */
  over(now: number) {
    return (now - this.start) / 1000 - this.how.wait > this.how.secs * this.how.rounds
  }
}
const alike = (a: Float32Array, b: Float32Array) => a.every((v, i) => Math.abs(v - b[i]) <= 1e-4)
type Change = {
  at: number
  n: number
  from: Float32Array
  till: Float32Array
  start: number
  secs: number
  curve: Ease
}
/** Changes that take a moment, as asked for by `transition`. */
export class Slide {
  private list: Change[] = []
  /** A width on its way, in the units it was written in. */
  width: { from: number; to: number; start: number; secs: number; curve: Ease } | null = null
  unit = ''
  busy = false
  /** The look has changed from what is `shown` to `to`. */
  note(said: string, shown: Float32Array, to: Float32Array, was: Words, is: Words, now: number) {
    for (const one of split(said, ',')) {
      const [name] = split(one, ' '),
        t = times(one.slice(name.length)),
        m = /^([\d.]+)(px|%)$/
      if (name === 'width') {
        const a = m.exec(was.width ?? ''),
          b = m.exec(is.width ?? '')
        if (a && b && a[2] === b[2] && a[1] !== b[1]) {
          this.unit = a[2]
          this.width = { from: this.wide(now) ?? +a[1], to: +b[1], start: now, secs: t.secs, curve: t.curve }
        }
        continue
      }
      for (const [at, n] of PARTS[name] ?? []) {
        const from = shown.slice(at, at + n),
          till = to.slice(at, at + n)
        // on its way there already: it goes on, however often the look is worked out again
        if (this.list.some((c) => c.at === at && alike(c.till, till))) continue
        this.list = this.list.filter((c) => c.at !== at)
        if (!alike(from, till))
          this.list.push({ at, n, from, till, start: now, secs: t.secs, curve: t.curve })
      }
    }
  }
  wide(now: number): number | null {
    const w = this.width
    if (!w) return null
    const k = (now - w.start) / 1000 / w.secs
    if (k >= 1) this.width = null
    return k >= 1 ? w.to : w.from + (w.to - w.from) * w.curve(k)
  }
  /** False = everything has arrived. */
  put(now: number, to: Float32Array): boolean {
    this.list = this.list.filter((c) => (now - c.start) / 1000 < c.secs)
    for (const c of this.list) {
      const k = c.curve((now - c.start) / 1000 / c.secs)
      for (let i = 0; i < c.n; i++) to[c.at + i] = c.from[i] + (to[c.at + i] - c.from[i]) * k
    }
    return !!this.list.length || !!this.width
  }
}
