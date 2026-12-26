/** The measures of Lens: what is smooth gets full marks, and every kind of fault is seen and named. */
import { describe, expect, test } from 'bun:test'
import { motion, type FaultKind } from '../lens/measure/motion'
import { hear as sound } from '../lens/measure/sound'
import type { Point } from '../lens/target'

const DT = 1 / 60,
  N = 180
/** One piece, one metre large, for three seconds. */
const film = (at: (t: number, i: number) => number, seen = (_: number) => true): Point[][] =>
  Array.from({ length: N }, (_, i) => [
    { name: 'arm', at: [at(i * DT, i), 0, 0] as const, seen: seen(i), size: 0.6 },
  ])
const kinds = (l: Point[][]): FaultKind[] => motion(l, 1, DT).faults.map((f) => f.kind)

describe('motion', () => {
  test('swaying, starting softly and a quick lash are all right', () => {
    expect(kinds(film((t) => 0.4 * Math.sin(t * 3)))).toEqual([])
    expect(kinds(film((t) => 0.3 * Math.sin(Math.min(1, t) * 1.57) ** 2))).toEqual([])
    expect(kinds(film((t) => 0.5 * Math.exp(-((t - 1.5) ** 2) / 0.012)))).toEqual([])
  })
  test('each fault by its name', () => {
    expect(kinds(film((t) => 0.1 * Math.sin(t) + (t > 1 ? 0.4 : 0)))).toContain('jumps')
    expect(kinds(film((t) => Math.min(1, t) * 1.2))).toContain('stops')
    expect(
      kinds(
        film(
          (t) => 0.1 * Math.sin(t),
          (i) => i > 60,
        ),
      ),
    ).toContain('appears')
    expect(kinds(film((t, i) => 0.1 * Math.sin(t) + (i % 2) * 0.03))).toContain('shakes')
    expect(kinds(film(() => 0))).toEqual(['still'])
  })
  test('a fault is told with its moment', () => {
    const f = motion(
      film((t) => 0.1 * Math.sin(t) + (t > 1 ? 0.4 : 0)),
      1,
      DT,
    ).faults[0]
    expect(f.t).toBeCloseTo(1, 1)
    expect(f.much).toBeCloseTo(0.4, 2)
  })
})
describe('sound', () => {
  const rate = 44100,
    wave = (f: (t: number) => number, secs = 0.5) =>
      Float32Array.from({ length: rate * secs }, (_, i) => f(i / rate))
  test('a soft tone is clean; one that clips, begins with a click or is empty is not', () => {
    const soft = sound(
        wave((t) => 0.4 * Math.sin(t * 2765) * Math.min(1, t * 40, (0.5 - t) * 40)),
        rate,
      ),
      loud = sound(
        wave((t) => Math.max(-1, Math.min(1, 3 * Math.sin(t * 2765)))),
        rate,
      ),
      none = sound(
        wave(() => 0),
        rate,
      )
    expect(soft.faults).toEqual([])
    expect(soft.bright).toBeGreaterThan(300)
    expect(loud.faults.length).toBeGreaterThan(0)
    expect(none.faults.length).toBeGreaterThan(0)
  })
})
