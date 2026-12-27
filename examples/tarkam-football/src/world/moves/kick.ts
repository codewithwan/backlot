/** A shot: two steps up to the ball, the leg draws back, hits, and goes on after it. Then he walks back, and the ball comes back to him. */
import type { Sizes } from '../body/bones'
import { bump, curve, type Keys, type Pose, soft } from '../body/pose'
import { BALL } from './gait'

export const KICK = 3.6
/** When the foot is at the ball. */
export const HIT = 0.8
const BALL_AT = 0.98
/** One step from place to place: when, and to where, forward and outwards. The foot lies still before and after. */
type Hop = readonly [from: number, to: number, z: number, x: number, high: number]
function walk(t: number, z: number, x: number, l: readonly Hop[]) {
  let y = 0,
    p = 0
  for (const [a, b, to, wide, high] of l) {
    if (t <= a) break
    const k = Math.min(1, (t - a) / (b - a)),
      s = soft(k)
    y = high * Math.sin(k * Math.PI) ** 1.2
    // heel first up, then flat again
    p = 0.75 * bump(k, 0, 0.8) * Math.min(1, high * 9)
    z += (to - z) * s
    x += (wide - x) * s
  }
  return { z, x, y, p }
}
/** With the right foot. `turns` = the next one is with the other foot, so he walks back to the other side. He comes from his left side, as everybody does who wants to hit it hard: `swap` in pose.ts makes a left foot of it. */
export function kick(p: Pose, time: number, z: Sizes, turns = false) {
  const t = time % KICK,
    end = turns ? -1 : 1,
    [one, two] = [[0.12, 0.28], [-0.02, -0.08]] as const,
    [toL, toR] = turns ? [two, one] : [one, two],
    c = (l: Keys) => curve(t, l),
    [L, R] = p.feet,
    [aL, aR] = p.arms
  // the left foot stands beside the ball
  Object.assign(L, walk(t, 0.12, 0.28, [[0.32, 0.6, 0.86, 0.15, 0.13], [1.94, 2.18, 0.34, 0.2, 0.08], [2.38, 2.6, ...toL, 0.06]]), { out: 0.1, knee: 0.12 })
  L.toes = L.y < 0.01 ? L.p : L.p * 0.6
  Object.assign(R, walk(t, -0.02, -0.08, [[0.1, 0.36, 0.34, 0.02, 0.09]]), { out: 0.1, knee: 0.15, toes: 0 })
  if (t > 0.42 && t < 1.36) {
    // the ankle on its way: far back with a bent knee, whipped through the ball, and across him with a long leg
    const up = z.ankle / z.s,
      back = z.ball / z.s,
      y = c([[0.42, up], [0.5, 0.21], [0.62, 0.42], [0.72, 0.285], [HIT, 0.205], [0.88, 0.27], [0.99, 0.38], [1.12, 0.31], [1.36, up]]),
      d = c([[0.42, 0.34 - back], [0.5, 0.12], [0.62, -0.04], [0.72, 0.26], [HIT, 0.72], [0.88, 1.03], [0.99, 1.25], [1.12, 1.21], [1.36, 1.04]]),
      q = c([[0.42, 0], [0.5, 0.7], [0.62, 1.5], [0.72, 1.45], [HIT, 1], [0.88, 0.5], [0.99, 0], [1.12, -0.15], [1.36, 0]])
    R.p = q
    R.y = y - (up * Math.cos(q) + back * Math.sin(q))
    // the toes hold on to the ground until the heel is up
    R.z = 0.34 + (d - (up * Math.sin(q) - back * Math.cos(q)) - 0.34) * soft(t, 0.42, 0.52)
    R.x = c([[0.42, 0.02], [0.62, 0.17], [0.72, 0.15], [HIT, 0.07], [0.99, -0.12], [1.12, -0.08], [1.36, 0.08]])
    R.toes = 0.5 * (1 - soft(t, 0.42, 0.52))
    R.out = c([[0.42, 0.1], [0.62, 0.3], [HIT, 0.15], [1, -0.2], [1.36, 0.1]])
    R.knee = c([[0.42, 0.15], [0.62, 0.55], [HIT, 0.2], [1, 0], [1.36, 0.15]])
  } else if (t >= 1.36) {
    Object.assign(R, walk(t, 1.04 + back0(z), 0.08, [[1.72, 1.96, 0.62, 0.04, 0.08], [2.16, 2.4, ...toR, 0.08]]))
    R.toes = R.y < 0.01 ? R.p : R.p * 0.6
  }
  p.hips.z = c([[0.08, 0.04], [0.36, 0.26], [0.6, 0.43], [HIT, 0.54], [1, 0.68], [1.36, 1.0], [1.68, 1.0], [1.95, 0.72], [2.17, 0.42], [2.4, 0.12], [2.6, 0.04]])
  p.hips.x = c([[0.1, 0.18], [0.36, 0.13], [0.6, 0.1], [HIT, 0.1], [1.05, 0.09], [1.4, 0.02], [1.9, 0.05], [2.5, 0.18 * end]])
  p.hips.y = c([[0, -0.03], [0.12, -0.055], [0.4, -0.06], [0.62, -0.12], [HIT, -0.1], [0.99, -0.035], [1.2, -0.05], [1.5, -0.03], [1.85, -0.045], [2.3, -0.03]])
  p.hips.p = c([[0, 0.05], [0.4, 0.14], [0.62, 0.1], [HIT, -0.12], [1, -0.24], [1.4, 0.05], [1.9, -0.03], [2.4, 0.05]])
  // hips first, then the chest: that is where the strength comes from
  p.hips.w = c([[0, -0.2], [0.3, -0.25], [0.62, -0.62], [HIT, 0.05], [1, 0.55], [1.4, 0.1], [1.8, 0], [2.6, -0.2 * end]])
  p.hips.r = c([[0.3, 0], [0.62, -0.1], [HIT, -0.2], [1, -0.2], [1.4, 0]])
  p.spine.p = c([[0, 0.05], [0.4, 0.06], [0.62, -0.12], [0.84, 0.2], [1.02, 0.26], [1.45, 0.05]])
  p.spine.w = c([[0.3, 0], [0.62, 0.3], [0.84, -0.06], [1.02, -0.36], [1.45, 0]])
  p.spine.r = c([[0.4, 0], [HIT, -0.06], [1.05, 0.06], [1.4, 0]])
  p.chest.p = c([[0, 0.02], [0.64, -0.16], [0.88, 0.2], [1.08, 0.2], [1.5, 0]])
  p.chest.w = c([[0.3, 0], [0.64, 0.5], [0.88, -0.05], [1.06, -0.46], [1.5, 0]])
  p.head.p = c([[0, 0.12], [0.5, 0.2], [0.82, 0.24], [1, 0.02], [1.3, -0.05], [2.3, 0.05], [3.1, 0.14], [KICK, 0.12]])
  p.head.w = -(p.hips.w + p.spine.w + p.chest.w) * 0.8
  p.head.r = -(p.hips.r + p.spine.r) * 0.8
  // the arm of the other side is thrown back, and comes across in front when the leg goes through
  aL.f = c([[0.1, 0], [0.4, -0.3], [0.64, 0.1], [0.84, 0.55], [1.04, 0.75], [1.45, 0.15], [1.9, 0.1], [2.4, 0]])
  aL.o = c([[0.1, 0.24], [0.4, 0.5], [0.64, 1.35], [0.84, 1.05], [1.04, 0.5], [1.5, 0.28], [2.4, 0.24]])
  aL.e = c([[0.1, 0.4], [0.64, 0.3], [1.04, 0.95], [1.5, 0.5], [2.4, 0.4]])
  aR.f = c([[0.1, 0], [0.38, 0.4], [0.64, 0.5], [0.84, -0.2], [1.04, -0.75], [1.45, -0.1], [1.9, -0.1], [2.4, 0]])
  aR.o = c([[0.1, 0.24], [0.64, 0.45], [0.88, 0.6], [1.06, 0.6], [1.5, 0.28], [2.4, 0.24]])
  aR.e = c([[0.1, 0.4], [0.38, 0.9], [0.64, 0.9], [1.05, 0.5], [1.5, 0.5], [2.4, 0.4]])
  aL.t = aR.t = 0.1
  aL.grip = aR.grip = c([[0.2, 0.35], [0.7, 0.1], [1.05, 0.2], [1.5, 0.4]])
  const f = p.face
  f.slantL = f.slantR = c([[0.1, 0.2], [0.6, 0.8], [1, 0.7], [1.4, 0]])
  f.browL = c([[1.1, 0], [1.4, 0.5], [2.4, 0.3], [KICK, 0]])
  f.puff = bump(t, 0.52, 1.2) > 0.05 ? 1 : 0
  f.smirk = 1 - f.puff
  f.lidL = f.lidR = c([[0, 0.2], [0.7, 0.3], [0.82, 0.42], [1.2, 0.1], [2.4, 0.2]])
  f.y = c([[0, -0.6], [0.8, -0.8], [1, 0.1], [2, 0], [2.9, -0.4], [KICK, -0.6]])
  // away with it, and back from somebody who is not in the picture
  const away = t - HIT
  p.ball.size = 1
  p.ball.x = -0.075
  if (away < 0) Object.assign(p.ball, { z: BALL_AT, y: BALL })
  else if (away < 1) Object.assign(p.ball, { z: BALL_AT + 15 * away, y: BALL + 3.4 * away - 2.6 * away * away })
  else {
    const k = Math.min(1, (away - 1) / 1.45)
    Object.assign(p.ball, { z: BALL_AT + 11 * (1 - k) ** 2, y: BALL })
  }
}
/** From the ankle to the ball of a foot that stands flat. */
const back0 = (z: Sizes) => z.ball / z.s
