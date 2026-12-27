/** Running, from the first step to a sprint, and with a ball. A foot that stands goes back exactly as fast as he goes forward, so it never slides:
    where the feet are is worked out here, and knees and hips follow. */
import type { Sizes } from '../body/bones'
import { lerp, type Pose, soft } from '../body/pose'

export type Going = {
  /** Where in a double step he is, 0 to 1. The left foot comes down at 0, the right one half a turn later. */ at: number
  /** How fast, in his own size a second. */ v: number
  /** 0 = runs easily, 1 = sprints. */ fast: number
  /** 0 = without a ball, 1 = low, with the ball at his feet. */ ball: number
  /** Which way he turns, to lean into it. */ lean: number
  /** Where he goes, seen from where he looks: 0 = ahead, positive = to his left, half a turn = backwards. */ aside: number
  /** How strongly he moves: arms and hips. */ swing: number
  /** In a match one sees him from far away: everything a little larger, and he never just stands there. 0 or 1. */ match: number
}
const TURN = Math.PI * 2
/** Double steps in a second. */
export const beat = (g: Pick<Going, 'v' | 'fast' | 'ball'>) =>
  lerp(1.15 + 0.17 * Math.min(4, g.v), 2.3, g.fast) + 0.16 * g.ball
/** The share of a double step that one foot stands. */
const stands = (g: Going) => lerp(lerp(0.6, 0.35, soft(g.v, 0.4, 3.6)), 0.27, g.fast) + 0.05 * g.ball

/** A soft line through a few points, with the speed it has at its ends. */
function through(k: number, l: readonly (readonly [number, number])[], v0: number, v1: number) {
  let i = 0
  while (i < l.length - 2 && k > l[i + 1][0]) i++
  const lean = (j: number) =>
      j === 0
        ? v0
        : j === l.length - 1
          ? v1
          : (l[j + 1][1] - l[j - 1][1]) / (l[j + 1][0] - l[j - 1][0]),
    long = l[i + 1][0] - l[i][0],
    t = (k - l[i][0]) / long,
    [t2, t3] = [t * t, t * t * t]
  return (
    l[i][1] * (2 * t3 - 3 * t2 + 1) +
    lean(i) * long * (t3 - 2 * t2 + t) +
    l[i + 1][1] * (3 * t2 - 2 * t3) +
    lean(i + 1) * long * (t3 - t2)
  )
}
type Step = { y: number; z: number; p: number; toes: number; /** It carries him. */ stands: boolean; swing: number }
/** Where one foot is. `at` = 0 when it comes down. */
export function step(at: number, g: Going, z: Sizes): Step {
  const duty = stands(g),
    f = beat(g),
    long = (g.v * duty) / f,
    [from, to] = [0.44 * long + 0.08, -0.56 * long + 0.08],
    // small steps hardly leave the ground
    big = soft(g.v, 0.3, 3),
    push = lerp(0.35, lerp(0.95, 1.08, g.fast), big),
    [up, back] = [z.ankle / z.s, z.ball / z.s],
    ankle = (p: number, y: number, q: number) =>
      [y + up * Math.cos(p) + back * Math.sin(p), q + up * Math.sin(p) - back * Math.cos(p)] as const
  if (at < duty) {
    const k = at / duty,
      p = 0.1 * (1 - soft(k, 0, 0.25)) + push * soft(k, 0.38, 1.04)
    return { y: 0, z: lerp(from, to, k), p, toes: p, stands: true, swing: 0 }
  }
  const k = (at - duty) / (1 - duty),
    tall = (1 - duty) / f,
    pe = 0.1 + push * 0 + push * soft(1, 0.38, 1.04) - 0.1,
    [y0, z0] = ankle(pe, 0, to),
    [y1, z1] = ankle(0.1, 0, from),
    kick = lerp(0.1, lerp(0.35, 0.5, g.fast) - 0.1 * g.ball, big),
    p = through(
      k,
      [
        [0, pe],
        [0.3, lerp(0.45, lerp(1.3, 1.65, g.fast), big)],
        [0.72, lerp(0.1, 0.3, big)],
        [1, 0.1],
      ],
      1.5 * big,
      0,
    ),
    y = through(
      k,
      [
        [0, y0],
        [0.34, Math.max(y0 + 0.02, kick)],
        [0.66, lerp(0.12, lerp(0.31, 0.42, g.fast) - 0.09 * g.ball, big)],
        [1, y1],
      ],
      0.5 * big,
      -0.32 * big,
    ),
    d = through(
      k,
      [
        [0, z0],
        [0.34, lerp(z0 * 0.6, z0 * 0.8 - 0.02, big)],
        [0.66, lerp(0, lerp(0.12, 0.2, g.fast), big)],
        [1, z1],
      ],
      -g.v * tall * 0.8,
      -g.v * tall * 0.55,
    ),
    [ay, az] = ankle(p, 0, 0)
  return { y: Math.max(0.004, y - ay), z: d - az, p, toes: pe * (1 - soft(k, 0, 0.25)), stands: false, swing: k }
}
/** Everything of him while he runs. */
export function gait(p: Pose, g: Going, z: Sizes) {
  const { at, fast, swing } = g,
    big = soft(g.v, 0.2, 3),
    duty = stands(g),
    // lowest when a foot is under him, highest in the air between two steps
    bob = Math.cos((at - duty / 2) * 2 * TURN),
    // the left leg is in front at 0
    lead = Math.cos((at - 0.03) * TURN),
    late = (by: number) => Math.cos((at - 0.03 - by) * TURN),
    b = g.ball,
    m = g.match,
    // slow, and ready for anything: low, wide, on his toes
    ready = m * (1 - big)
  p.hips.y = -lerp(0.018, lerp(0.08, 0.095, fast), big) - 0.045 * b - bob * lerp(0.008 + 0.012 * m, 0.03 + 0.032 * m, big) * (1 - 0.35 * b) - 0.085 * ready
  p.hips.x = -Math.sin((at - duty / 2 + 0.25) * TURN) * -0.012 * big + g.lean * 0.04
  p.hips.p = lerp(0.03, lerp(0.1, 0.24, fast), big) + 0.06 * b + 0.2 * ready
  p.hips.w = -lead * lerp(0.05, lerp(0.15, 0.22, fast), big) * swing
  p.hips.r = Math.sin((at - duty / 2 + 0.25) * TURN) * -0.05 * big - g.lean * 0.16
  p.spine.p = lerp(0.02, lerp(0.05, 0.13, fast), big) + 0.08 * b + 0.14 * ready
  p.spine.w = late(0.03) * 0.14 * big * swing
  p.hips.r *= 1 + 0.7 * m
  p.spine.r = -p.hips.r * 0.6
  p.chest.p = lerp(0, lerp(0.02, 0.1, fast), big) + 0.05 * b + bob * 0.02 * big
  p.chest.w = late(0.05) * lerp(0.2, 0.3, fast) * big * swing
  p.chest.r = -p.hips.r * 0.5
  // the head stays where it looks, whatever the rest of him does
  p.head.p = -(p.hips.p + p.spine.p + p.chest.p) * lerp(0.95, 0.8, b) + 0.3 * b - 0.04 * fast
  p.head.w = -(p.hips.w + p.spine.w + p.chest.w) * 0.85
  p.head.r = -(p.hips.r + p.spine.r + p.chest.r) + g.lean * 0.06
  for (const i of [0, 1] as const) {
    const side = i ? -1 : 1,
      s = step((at + (i ? 0.5 : 0)) % 1, g, z),
      f = p.feet[i],
      a = p.arms[i],
      // the arm goes with the leg of the other side
      way = -side * late(0.02),
      hand = -side * late(0.09)
    f.x = lerp(0.085, lerp(0.068, 0.062, fast), big) + 0.035 * b + 0.065 * ready
    // in a match his knees come up higher
    f.y = s.y * (1 + 0.22 * m * big)
    f.z = s.z + (p.hips.z || 0)
    if (Math.abs(g.aside) > 0.02) {
      // the same step, only in another direction: legs a little wider, so that they pass each other
      const d = s.z - 0.08
      f.x += 0.06 * Math.abs(Math.sin(g.aside)) + side * d * Math.sin(g.aside)
      f.z = 0.08 + d * Math.cos(g.aside)
    }
    f.p = s.p
    f.toes = s.toes
    f.out = lerp(0.16, 0.06, big)
    f.knee = 0.1 + 0.12 * b + 0.25 * ready
    a.f = (way * lerp(0.22, lerp(0.72, 1.05, fast), big) * swing - 0.08 * big) * (1 - 0.45 * b) + 0.1 * b + 0.25 * ready
    a.o = lerp(0.16, lerp(0.3, 0.36, fast), big) + 0.42 * b + 0.42 * ready + 0.1 * m * big
    a.t = lerp(0.1, 0.24 + 0.18 * way, big) * (1 - 0.6 * b)
    a.e = lerp(0.3, lerp(1.45, 1.95, fast) + 0.3 * hand, big) - 0.45 * b + 0.6 * ready
    a.hf = 0.12 * hand * big
    a.hi = 0.08 - 0.3 * b
    a.grip = lerp(0.35, lerp(0.55, 0.12, fast), big) * (1 - 0.6 * b)
    a.k = 0
  }
  const c = p.face
  c.lidL = c.lidR = lerp(0.22, 0.12, fast)
  c.smirk = 1 - soft(fast, 0.4, 0.6)
  c.grin = 0
  c.puff = soft(fast, 0.4, 0.6) * (0.75 + 0.25 * Math.sin(at * TURN * 2))
  c.browL = 0.1
  c.browR = 0.1
  c.slantL = c.slantR = 0.55 * fast
  c.y = -0.6 * b
  p.ball.size = 0
}
/** Half the width of a ball. */
export const BALL = 0.115
/** The ball in front of somebody who runs with it: every step touches it, it hurries ahead, and he catches up. */
export function lead(p: Pose, g: Going, z: Sizes) {
  // touched by the foot that swings, just before it comes down
  const touch = 0.86,
    half = (((g.at - touch) % 0.5) + 0.5) % 0.5,
    k = half * 2,
    // which foot had it last
    left = (((g.at - touch) % 1) + 1) % 1 < 0.5,
    toe = step(touch, g, z).z + 0.075 + BALL,
    side = left ? 1 : -1,
    x = 0.075
  p.ball.z = toe + 0.24 * 4 * k * (1 - k) * 0.5
  p.ball.x = lerp(side * x, -side * x, soft(k, 0, 0.95))
  p.ball.y = BALL
  p.ball.size = 1
  // he sways over the ball: that is where a trick begins
  const sway = Math.sin(g.at * TURN + 0.9)
  const more = 1 + 1.1 * g.match
  p.hips.x += 0.035 * sway * g.ball * more
  p.hips.w += 0.12 * sway * g.ball * g.match
  p.chest.r -= 0.1 * sway * g.ball * more
  p.chest.w -= 0.16 * sway * g.ball * g.match
  p.head.r += 0.06 * sway * g.ball * more
}
