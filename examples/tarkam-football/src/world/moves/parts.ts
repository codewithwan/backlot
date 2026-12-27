/** What all acts are put together from. */
import type { Sizes } from '../body/bones'
import { type Foot, lerp, type Pose, soft } from '../body/pose'

export type Way = {
  /** How long it takes, and when it happens: when the foot is at the ball, or the hands. */ secs: number
  hit: number
  /** Which foot carries him meanwhile: the walk goes on from there. */ stands?: boolean
  /** He may run on, and do something else at any time. */ free?: boolean
  /** His hands go to his head: their places are told from there. */ head?: boolean
  put: (p: Pose, t: number, z: Sizes, hard: number) => void
}
export const back = (z: Sizes) => z.ball / z.s,
  up = (z: Sizes) => z.ankle / z.s
/** Puts a foot by its ankle: outwards, height and forward from the hips, sole pitched by q. */
export function ankle(f: Foot, z: Sizes, k: number, x: number, y: number, d: number, q: number) {
  f.x = lerp(f.x, x, k)
  f.y = lerp(f.y, Math.max(0, y - (up(z) * Math.cos(q) + back(z) * Math.sin(q))), k)
  f.z = lerp(f.z, d - (up(z) * Math.sin(q) - back(z) * Math.cos(q)), k)
  f.p = lerp(f.p, q, k)
  f.toes *= 1 - k
}
/** Something lies over what he does already: how much of it, soft at both ends. */
export const over = (t: number, secs: number, begin = 0.07, end = 0.2) => soft(t, 0, begin) * (1 - soft(t, secs - end, secs))
export const to = (o: object, k: number, v: Record<string, number>) => {
  const l = o as Record<string, number>
  for (const n in v) l[n] = lerp(l[n], v[n], k)
}
export const strain = (p: Pose, k: number) => {
  if (k < 0.3) return
  Object.assign(p.face, { puff: 1, smirk: 0, grin: 0, arcs: 0, slantL: 0.8, slantR: 0.8 })
}
/** On his way up from the ground: one knee down, the other foot already stands, a hand on the ground. */
export function kneels(p: Pose, k: number, z: Sizes, lean = 0) {
  const [L, R] = p.feet
  to(p.hips, k, { x: 0, y: -0.33, z: -0.02, p: 0.42 + lean, r: 0.05, w: 0 })
  to(p.spine, k, { p: 0.18, r: 0, w: 0 })
  to(p.chest, k, { p: 0.1, r: 0, w: 0 })
  to(p.head, k, { p: -0.5, r: 0, w: 0 })
  ankle(L, z, k, 0.1, 0.13, -0.24, 1.2)
  ankle(R, z, k, 0.13, up(z), 0.2, 0)
  to(L, k, { knee: 0.25, out: 0.1, r: 0 })
  to(R, k, { knee: 0.35, out: 0.2, r: 0 })
  to(p.arms[0], k, { k: 0, f: 0.75, o: 0.35, e: 0.25, t: 0, grip: 0 })
  // the other hand on his knee
  to(p.arms[1], k, { k: 0, f: 0.95, o: 0.3, e: 0.7, t: 0, grip: 0.2 })
}
