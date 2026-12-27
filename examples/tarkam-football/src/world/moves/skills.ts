/** What makes people beside the field shout: tricks with the ball, a ball taken out of the air, headers, the bicycle kick, and a somersault for joy.
    Like the others in acts.ts all of it is written for his right side. */
import type { Sizes } from '../body/bones'
import { bump, curve, type Foot, type Keys, lerp, type Pose, soft } from '../body/pose'
import { ankle, kneels, over, strain, to, type Way } from './parts'

export type Skill = 'stepover' | 'croqueta' | 'roulette' | 'flick' | 'chest' | 'thigh' | 'nod' | 'overhead' | 'flip'
/** How high his hips are when he stands, and how long a leg is, in shares of his size. */
const HIPS = 0.7055,
  LEG = 0.6

/** A leg as his body sees it, whichever way up he is: `a` = lifted forward, `long` = 1 for a straight one, `toe` = toes pointed. */
function leg(f: Foot, z: Sizes, k: number, p: number, high: number, ahead: number, a: number, long: number, toe: number, x = 0.1) {
  const w = p - a
  ankle(f, z, k, x, Math.max(0.09, high - LEG * long * Math.cos(w)), ahead - LEG * long * Math.sin(w), w + toe)
}
/** The foot goes around in front of the ball without touching it, he drops his shoulder, and is gone on the other side. */
function stepover(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.62, 0.06, 0.16),
    R = p.feet[1],
    o = p.hips.z,
    around = soft(t, 0.02, 0.27),
    fake = bump(t, 0.06, 0.42)
  // from inside over the front to the outside
  ankle(R, z, k * (1 - soft(t, 0.36, 0.5)), c([[0, 0.02], [0.13, 0], [0.26, 0.3], [0.5, 0.26]]), 0.12 + 0.13 * Math.sin(around * Math.PI), o + c([[0, 0.2], [0.13, 0.54], [0.26, 0.36], [0.5, 0.02]]), c([[0, 0.2], [0.14, -0.1], [0.3, 0.1]]))
  R.knee += 0.35 * fake
  p.hips.y -= (0.1 + 0.05 * fake) * k
  p.hips.x -= 0.15 * fake
  p.hips.r += 0.16 * fake
  p.hips.w -= 0.24 * fake
  p.spine.r += 0.14 * fake
  p.chest.w -= 0.34 * fake
  p.chest.r += 0.16 * fake
  p.head.w += 0.3 * fake
  // and off to his left
  const goes = bump(t, 0.3, 0.66)
  p.hips.r -= 0.14 * goes
  p.chest.w += 0.3 * goes
  to(p.arms[0], k, { o: 0.95 + 0.3 * fake, f: 0.35, e: 0.6, k: 0, grip: 0.1 })
  to(p.arms[1], k, { o: 1.15 - 0.4 * fake, f: -0.35, e: 0.5, k: 0, grip: 0.1 })
}
/** From the inside of one foot to the inside of the other one, quick as a wink. */
function croqueta(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.5, 0.05, 0.16),
    [L, R] = p.feet,
    o = p.hips.z,
    goes = bump(t, 0.02, 0.44)
  ankle(R, z, k * (1 - soft(t, 0.24, 0.36)), c([[0, 0.12], [0.07, 0.12], [0.17, -0.12], [0.32, 0.02]]), c([[0, 0.13], [0.07, 0.15], [0.17, 0.13], [0.3, 0.2]]), o + c([[0, 0.16], [0.08, 0.22], [0.18, 0.22], [0.34, 0.05]]), 0.05)
  ankle(L, z, k * soft(t, 0.1, 0.2) * (1 - soft(t, 0.36, 0.48)), c([[0.1, 0.24], [0.21, 0.2], [0.3, 0.1], [0.46, 0.08]]), c([[0.1, 0.17], [0.21, 0.13], [0.36, 0.14]]), o + c([[0.1, 0.1], [0.21, 0.22], [0.32, 0.4], [0.46, 0.16]]), 0.05)
  to(R, k * goes, { out: 0.8, knee: 0.5 })
  to(L, k * goes, { out: 0.7, knee: 0.45 })
  p.hips.y -= 0.09 * goes
  p.hips.x += 0.12 * c([[0, 0], [0.12, -0.6], [0.28, 1], [0.5, 0]])
  p.hips.r -= 0.2 * c([[0, 0], [0.1, -0.4], [0.24, 1], [0.5, 0]])
  p.spine.r += 0.1 * goes
  p.chest.w += 0.2 * c([[0, 0], [0.1, -1], [0.3, 1], [0.5, 0]])
  p.arms.forEach((a, i) => to(a, k, { o: 1.1, f: i ? -0.3 : 0.4, e: 0.45, k: 0, grip: 0.1 }))
}
/** The sole pulls it back, he turns around it with his back to the other one, and takes it along: whoever moves him turns him. */
function roulette(p: Pose, t: number, z: Sizes) {
  const k = over(t, 0.66, 0.06, 0.16),
    [L, R] = p.feet,
    o = p.hips.z,
    first = bump(t, 0, 0.3),
    then = bump(t, 0.26, 0.6)
  ankle(R, z, first, 0.03, 0.31, o + curve(t, [[0, 0.34], [0.2, 0.1]]), 0)
  ankle(L, z, then, 0.03, 0.31, o + curve(t, [[0.26, 0.1], [0.56, 0.3]]), 0)
  p.hips.y -= 0.05 * k
  to(p.hips, k, { r: 0.14, p: 0.06 })
  to(p.head, k, { w: 0.4 * bump(t, 0.05, 0.6) })
  p.arms.forEach((a, i) => to(a, k, { o: i ? 0.75 : 1.2, f: i ? 0.6 : 0.05, e: i ? 0.9 : 0.35, k: 0, grip: 0.1 }))
}
/** Toes under the ball, and up it goes over whoever stands there. */
function flick(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.55, 0.05, 0.2),
    R = p.feet[1],
    o = p.hips.z
  ankle(R, z, k, 0.05, c([[0, 0.12], [0.08, 0.11], [0.17, 0.16], [0.28, 0.42], [0.55, 0.12]]), o + c([[0, 0.02], [0.08, 0.2], [0.17, 0.34], [0.28, 0.46], [0.55, 0.1]]), c([[0, 0.1], [0.1, 0.1], [0.2, -0.45], [0.3, -0.5], [0.55, 0]]))
  p.hips.y -= 0.08 * bump(t, 0, 0.24)
  to(p.hips, k, { p: c([[0, 0.05], [0.2, -0.1], [0.55, 0.02]]) })
  to(p.head, k, { p: c([[0, 0.3], [0.17, 0.2], [0.34, -0.55], [0.55, -0.4]]) })
  p.arms.forEach((a, i) => to(a, k, { o: 0.95, f: i ? -0.35 : 0.45, e: 0.4, k: 0, grip: 0.1 }))
  if (t > 0.18) Object.assign(p.face, { grin: 1, smirk: 0, puff: 0 })
}
/** Bent back under it, arms wide: his chest gives way, and it drops before his feet. */
function chest(p: Pose, t: number) {
  const k = over(t, 0.6, 0.05, 0.3),
    give = bump(t, -0.12, 0.3)
  p.hips.y -= 0.07 * k
  p.hips.z += 0.05 * k
  to(p.hips, k, { p: -0.16 })
  to(p.spine, k, { p: -0.28 + 0.18 * give })
  to(p.chest, k, { p: -0.34 + 0.34 * give, w: 0 })
  to(p.head, k, { p: 0.42 })
  p.arms.forEach((a) => to(a, k, { o: 1.1, f: -0.3 + 0.3 * give, e: 0.7, k: 0, grip: 0.1 }))
  for (const f of p.feet) f.x += 0.04 * k
}
/** His thigh comes up to meet it, and sinks with it. */
function thigh(p: Pose, t: number, z: Sizes) {
  const k = over(t, 0.55, 0.05, 0.2),
    high = curve(t, [[0, 0.75], [0.09, 1], [0.24, 0.6], [0.55, 0]]),
    R = p.feet[1]
  ankle(R, z, k * soft(high, 0, 0.3), 0.1, 0.12 + 0.32 * high, p.hips.z + 0.04 + 0.1 * high, 0.25)
  p.hips.r -= 0.06 * k
  to(p.spine, k, { p: -0.06 })
  to(p.head, k, { p: 0.38 })
  p.arms.forEach((a, i) => to(a, k, { o: 0.95, f: i ? -0.2 : 0.3, e: 0.5, k: 0, grip: 0.1 }))
}
/** Up, back like a bow, and through the ball with his forehead. */
function nod(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.7, 0.05, 0.2),
    up = 0.27 * c([[0, 0], [0.09, -0.35], [0.26, 1], [0.34, 0.9], [0.5, -0.3], [0.7, 0]]),
    snap = c([[0, 0], [0.18, -1], [0.27, 0.9], [0.4, 0.7], [0.7, 0]])
  p.hips.y += up * k
  to(p.hips, k, { p: 0.12 * snap, w: 0, r: 0 })
  to(p.spine, k, { p: 0.3 * snap, w: 0 })
  to(p.chest, k, { p: 0.26 * snap, w: 0 })
  to(p.head, k, { p: 0.4 * snap - 0.12, w: 0 })
  const fly = Math.max(0, up)
  for (const [i, f] of p.feet.entries()) leg(f, z, soft(fly, 0, 0.1), p.hips.p, HIPS + p.hips.y, p.hips.z, -0.35 - (i ? 0.45 : 0.1) * (1 - 0.5 * snap), 0.88, 0.5)
  p.arms.forEach((a) => to(a, k, { o: 1, f: -0.4 * snap + 0.2, e: 0.9, k: 0, grip: 0.4 }))
  strain(p, k)
}
/** Overhead kick, with his back to the goal: off the left foot, over backwards, the right one comes over the top and hits it. He lands on his back, rolls up over
    his seat, and gets to his feet. */
function overhead(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    [L, R] = p.feet
  kneels(p, soft(t, 0.96, 1.22) * (1 - soft(t, 1.3, 1.7)), z)
  const k = soft(t, 0, 0.08) * (1 - soft(t, 1.02, 1.28)),
    y = c([[0, -0.02], [0.1, -0.16], [0.2, 0.08], [0.32, 0.22], [0.42, 0.04], [0.56, -0.5], [0.62, -0.57], [0.7, -0.53], [0.8, -0.57], [1.02, -0.56], [1.3, -0.4]]),
    pitch = c([[0, 0], [0.1, 0.08], [0.2, -0.75], [0.32, -1.5], [0.42, -1.72], [0.6, -1.62], [0.86, -1.56], [1.06, -0.75], [1.3, -0.1]]),
    high = HIPS + y,
    // he falls together where he lands
    land = bump(t, 0.52, 0.86)
  to(p.hips, k, { x: 0, y, z: 0, p: pitch, r: 0, w: 0 })
  // his back is round when he comes down on it
  to(p.spine, k, { p: c([[0, 0.1], [0.12, -0.15], [0.32, 0.18], [0.6, 0.3], [0.95, 0.12], [1.2, 0.45]]), w: 0, r: 0 })
  to(p.chest, k, { p: c([[0, 0.05], [0.12, -0.2], [0.32, 0.15], [0.6, 0.25], [0.95, 0.1], [1.2, 0.35]]), w: 0, r: 0 })
  // he looks at the ball all the way, and then where it went
  to(p.head, k, { p: c([[0, -0.5], [0.32, -0.15], [0.6, 0.5], [0.9, -0.1], [1.2, 0]]), w: 0.7 * bump(t, 0.82, 1.2), r: 0 })
  // like scissors: the left one leads, and goes down when the other one comes
  leg(L, z, k, pitch, high, 0, c([[0, 0], [0.1, 0.1], [0.22, 1.5], [0.32, 0.75], [0.45, 0.4], [0.62, 0.95], [0.9, 0.85], [1.3, 1.2]]), c([[0, 0.95], [0.1, 0.86], [0.22, 0.72], [0.32, 0.8], [0.62, 0.7], [0.95, 0.66]]), 0.2)
  leg(R, z, k, pitch, high, 0, c([[0, -0.1], [0.12, -0.5], [0.22, 0.15], [0.31, 1.62], [0.42, 2.0], [0.6, 1.25], [0.75, 0.9], [0.95, 0.8], [1.3, 1.15]]), c([[0, 0.95], [0.14, 0.72], [0.22, 0.72], [0.31, 1.02], [0.42, 0.98], [0.62, 0.86], [0.95, 0.68]]), c([[0, 0.2], [0.3, 0.55], [0.6, 0.2]]), 0.08)
  for (const f of p.feet) to(f, k, { knee: 0.15 + 0.35 * land, out: 0.1, r: 0 })
  // both hands behind him, to break the fall
  p.arms.forEach((a, i) => to(a, k, { k: 0, f: c([[0, 0.5], [0.1, -0.7], [0.25, 0.9], [0.4, 0.1], [0.6, -0.5], [1, -0.55], [1.3, 0.3]]), o: c([[0, 0.5], [0.25, 1.2], [0.6, 0.95], [1.2, 0.5]]) + 0.08 * i, t: 0, e: c([[0, 0.5], [0.32, 0.25], [0.6, 0.35], [1.2, 0.3]]), grip: 0 }))
  strain(p, soft(t, 0.05, 0.15) * (1 - soft(t, 0.6, 0.8)))
}
/** For joy: over backwards all the way, and down on both feet with his arms up. */
function flip(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 1.35, 0.08, 0.3),
    fly = c([[0, 0], [0.16, -0.19], [0.26, 0.1], [0.44, 0.62], [0.62, 0.12], [0.7, -0.14], [0.9, -0.02], [1.35, 0]]),
    round = -Math.PI * 2 * soft(t, 0.18, 0.68),
    tuck = soft(t, 0.24, 0.38) * (1 - soft(t, 0.52, 0.66)),
    air = soft(t, 0.2, 0.26) * (1 - soft(t, 0.62, 0.7))
  p.hips.y = lerp(p.hips.y, fly, k)
  to(p.hips, k, { p: 0, r: 0, w: 0 })
  p.hips.p += t > 0.18 && t < 0.68 ? round : 0
  to(p.spine, k, { p: 0.3 * tuck - 0.16 * bump(t, 0.12, 0.32), r: 0, w: 0 })
  to(p.chest, k, { p: 0.25 * tuck - 0.16 * bump(t, 0.12, 0.32) - 0.1 * soft(t, 0.8, 1), r: 0, w: 0 })
  to(p.head, k, { p: -0.25 + 0.5 * tuck, r: 0, w: 0 })
  for (const f of p.feet) {
    leg(f, z, air, p.hips.p, HIPS + p.hips.y, p.hips.z, 1.75 * tuck, 1 - 0.42 * tuck, 0.4 * (1 - tuck))
    f.knee = lerp(f.knee, 0.3, k)
  }
  const cheers = soft(t, 0.7, 0.86)
  p.arms.forEach((a) => to(a, k, { k: 0, f: c([[0, 0.2], [0.12, -0.7], [0.24, 2.7], [0.4, 1.3], [0.62, 1], [0.86, 2.75]]), o: 0.25 + 0.55 * cheers, t: 0, e: 0.25 + 1.05 * tuck, grip: 0.5 }))
  if (k > 0.3) Object.assign(p.face, { grin: 1, smirk: 0, puff: 0, arcs: 0, browL: 0.8, browR: 0.8 })
}
/** `free` = his legs go on running, and he may do something else at any time. */
export const SKILLS: Record<Skill, Way> = {
  stepover: { secs: 0.62, hit: 0.3, free: true, put: stepover },
  croqueta: { secs: 0.5, hit: 0.2, free: true, put: croqueta },
  roulette: { secs: 0.66, hit: 0.33, free: true, put: roulette },
  flick: { secs: 0.55, hit: 0.17, stands: true, put: flick },
  chest: { secs: 0.6, hit: 0, free: true, put: chest },
  thigh: { secs: 0.55, hit: 0, free: true, put: thigh },
  nod: { secs: 0.7, hit: 0.26, put: nod },
  overhead: { secs: 1.7, hit: 0.32, put: overhead },
  flip: { secs: 1.35, hit: 0.68, put: flip },
}
/** Where the ball is during a trick, from where he stands, in metres: to his left, up from the ground, and ahead. */
export const WITH_BALL: Partial<Record<Skill, (t: number) => readonly [side: number, up: number, ahead: number]>> = {
  stepover: (t) => [curve(t, [[0, 0], [0.3, 0], [0.44, 0.2], [0.62, 0.12]]), 0, curve(t, [[0, 0.36], [0.28, 0.36], [0.44, 0.46], [0.62, 0.4]])],
  croqueta: (t) => [curve(t, [[0, -0.05], [0.07, -0.08], [0.2, 0.17], [0.32, 0.12], [0.5, 0.04]]), 0, curve(t, [[0, 0.33], [0.2, 0.3], [0.34, 0.5], [0.5, 0.38]])],
  roulette: (t) => [curve(t, [[0, 0], [0.3, 0.1], [0.66, 0]]), 0, curve(t, [[0, 0.36], [0.2, 0.12], [0.36, 0.1], [0.66, 0.42]])],
}
/** Off to one side while he does it: from when to when, and how hard, in metres a second a second. */
export const LEANS: Partial<Record<Skill, readonly [from: number, to: number, hard: number]>> = {
  stepover: [0.27, 0.47, 17],
  croqueta: [0.06, 0.28, 19],
}
