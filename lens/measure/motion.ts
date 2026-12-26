/** Does it move well? Works on places only, so it can judge anything that moves: a model, a puppet, a button. */
import type { Point } from '../target'

export type FaultKind = 'jumps' | 'stops' | 'appears' | 'vanishes' | 'shakes' | 'still'
export type Fault = { kind: FaultKind; name: string; /** Seconds from the start. */ t: number; much: number }
export type Motion = {
  /** 100 = nothing to complain about. */
  score: number
  faults: Fault[]
  /** How fast the fastest part moves in each step, in sizes of the whole thing a second. */
  speed: number[]
  /** How much of the time at least something moves, 0 to 1. */
  alive: number
}
export const WORDS: Record<FaultKind, string> = {
  jumps: 'is suddenly somewhere else',
  stops: 'stops dead from full speed',
  appears: 'is there from one picture to the next',
  vanishes: 'is gone from one picture to the next',
  shakes: 'trembles',
  still: 'nothing moves at all',
}
const COSTS: Record<FaultKind, number> = {
  jumps: 22,
  stops: 9,
  appears: 14,
  vanishes: 10,
  shakes: 6,
  still: 40,
}

type Track = {
  name: string
  at: (readonly [number, number, number] | null)[]
  size: number[]
  drawn: boolean[]
}
/** From one list of points per step to one track per thing. */
export function tracksOf(steps: Point[][]): Track[] {
  const by = new Map<string, Track>()
  steps.forEach((l, i) => {
    for (const p of l) {
      let q = by.get(p.name)
      if (!q)
        by.set(
          p.name,
          (q = {
            name: p.name,
            at: Array(steps.length).fill(null),
            size: Array(steps.length).fill(0),
            drawn: Array(steps.length).fill(false),
          }),
        )
      q.at[i] = p.at
      q.size[i] = p.size
      q.drawn[i] = p.seen
    }
  })
  return [...by.values()]
}
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const middle = (l: number[]) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 0)
const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)

/** Shares of the size of the whole: under this nobody sees it. */
const SEES = 0.02,
  /** Slower than this, in sizes a second, is standing still; faster than FAST a dead stop is felt. */
  SLOW = 0.04,
  FAST = 0.55
/** Drops, bubbles and sparks come and go all the time, and an eyelid is meant to be quick. */
const CRUMB = 0.05
function path(q: Track, whole: number, dt: number, sees: number) {
  const n = q.at.length,
    d = q.at.map((p, i) => {
      const was = i ? q.at[i - 1] : null
      return p && was && q.drawn[i] && q.drawn[i - 1] ? far(p, was) / whole : 0
    }),
    out: Fault[] = []
  const add = (kind: FaultKind, i: number, much: number) => out.push({ kind, name: q.name, t: i * dt, much })
  let quiet = -1
  for (let i = 1; i < n; i++) {
    const around = [...d.slice(Math.max(1, i - 5), i), ...d.slice(i + 1, i + 6)],
      usual = middle(around)
    if (d[i] > sees && d[i] > usual * 6 + 0.012) {
      if (i > quiet) add('jumps', i, d[i])
      quiet = i + 6
    }
    const before = mean(d.slice(Math.max(1, i - 4), i)) / dt,
      after = mean(d.slice(i, i + 4)) / dt
    if (i > 4 && i < n - 4 && i > quiet && before > FAST && after < before * 0.04 && after < SLOW) {
      add('stops', i, before)
      quiet = i + 8
    }
    if (q.drawn[i] !== q.drawn[i - 1]) {
      const size = Math.max(q.size[i], q.size[i - 1]) / whole
      if (size > 0.08) add(q.drawn[i] ? 'appears' : 'vanishes', i, size)
    }
  }
  return { d, faults: out }
}
/** Back and forth faster than eight times a second, for a third of a second: nothing alive does that. */
function trembles(q: Track, whole: number, dt: number): Fault[] {
  const long = Math.round(0.34 / dt),
    out: Fault[] = []
  for (let from = 1; from + long < q.at.length; from += long)
    for (const k of [0, 1, 2]) {
      let turns = 0,
        reach = 0,
        was = 0
      for (let i = from; i < from + long; i++) {
        const a = q.at[i - 1],
          b = q.at[i]
        if (!a || !b || !q.drawn[i]) continue
        const v = b[k] - a[k]
        if (v * was < 0) turns++
        if (v) was = v
        reach += Math.abs(v)
      }
      if (turns / (long * dt) > 16 && reach / Math.max(1, turns) > whole * 0.006) {
        out.push({ kind: 'shakes', name: q.name, t: from * dt, much: reach / whole })
        return out
      }
    }
  return out
}
/** `whole` = the size of the thing, in the same measure as the places; `moves` = the picture itself is known to change. */
export function motion(steps: Point[][], whole: number, dt: number, moves = false): Motion {
  const tracks = tracksOf(steps),
    speed: number[] = Array(steps.length).fill(0),
    faults: Fault[] = []
  // a corner has no size of its own: it is as large as the piece it belongs to
  const large = new Map(tracks.map((q) => [q.name, Math.max(...q.size) / whole]))
  for (const q of tracks) {
    const corner = q.name.endsWith('^'),
      own = large.get(corner ? q.name.slice(0, -1) : q.name) ?? 0
    // places without any size are given by hand, so they count
    if (own > 0 && own < CRUMB) continue
    const p = path(q, whole, dt, corner ? SEES * 4 : SEES)
    p.d.forEach((x, i) => (speed[i] = Math.max(speed[i], x / dt)))
    faults.push(...p.faults, ...trembles(q, whole, dt))
  }
  const alive = speed.length > 1 ? speed.slice(1).filter((v) => v > 0.002).length / (speed.length - 1) : 0
  if (tracks.length && alive < 0.02 && !moves)
    faults.push({ kind: 'still', name: 'everything', t: 0, much: 1 })
  const one = gathered(again(faults, tracks.length)),
    score = Math.max(0, Math.round(100 - one.reduce((n, f) => n + COSTS[f.kind], 0)))
  return { score, faults: one, speed, alive }
}
/** Nearly everything somewhere else at the same moment: the scene began once more, and that is no fault. */
function again(l: Fault[], tracks: number) {
  const at = new Map<number, number>()
  for (const f of l)
    if (f.kind !== 'shakes') at.set(Math.round(f.t * 60), (at.get(Math.round(f.t * 60)) ?? 0) + 1)
  const cuts = [...at].filter(([, n]) => tracks > 6 && n > tracks * 0.3).map(([i]) => i)
  return l.filter((f) => !cuts.some((i) => Math.abs(i - Math.round(f.t * 60)) < 3))
}
/** Twenty parts of one body that jump together are one fault. */
function gathered(l: Fault[]) {
  const out: Fault[] = []
  for (const f of [...l].sort((a, b) => a.t - b.t || b.much - a.much)) {
    const was = out.find((q) => q.kind === f.kind && Math.abs(q.t - f.t) < 0.12)
    if (!was) out.push({ ...f })
    else if (f.much > was.much) Object.assign(was, { much: f.much, name: f.name })
  }
  return out.slice(0, 24)
}
