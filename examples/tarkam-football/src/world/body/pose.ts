/** How a player holds himself, as plain numbers: angles in radians, lengths in shares of his size. Moves write into one of these, two of them can
    be mixed, and the rig in rig.ts turns the result into bones. */
export type Turn = { /** Forward. */ p: number; /** To his left. */ w: number; /** Over to his right. */ r: number }
export type Arm = {
  /** The upper arm: forward, out to the side, and turned inwards. */ f: number
  o: number
  t: number
  /** How far the elbow is bent. */ e: number
  /** The hand: bent inwards, turned, and forward. */ hi: number
  ht: number
  hf: number
  /** Fingers closed, 0 to 1, and the thumb held up, 0 to 1. */ grip: number
  thumb: number
  /** 1 = the wrist goes to a place instead: x outwards, y up, z forward, seen from what `Reach` says. */ k: number
  x: number
  y: number
  z: number
  /** Where the elbow points then: out, up, forward. */ ex: number
  ey: number
  ez: number
}
export type Foot = {
  /** The ball of the foot: x from his middle outwards, height above the ground, z forward. */ x: number
  y: number
  z: number
  /** Heel up, and toes turned out. */ p: number
  out: number
  /** Toes bent up, and the knee pushed outwards. */ toes: number
  knee: number
  /** Over to his right: a leg that lies on its side. */ r: number
}
export type Face = {
  /** Brows: up, and slanted like somebody angry. */ browL: number
  browR: number
  slantL: number
  slantR: number
  /** How far the lids are shut, 0 to 1. */ lidL: number
  lidR: number
  /** Where he looks: to his left, and up. */ x: number
  y: number
  /** Which mouth, and eyes that laugh: each 0 to 1. */ smirk: number
  grin: number
  puff: number
  arcs: number
}
export type Pose = {
  /** The middle of him: x to his left, y up, z forward, from where he stands. */
  hips: Turn & { x: number; y: number; z: number }
  spine: Turn
  chest: Turn
  head: Turn
  arms: [Arm, Arm]
  feet: [Foot, Foot]
  face: Face
  /** What hangs: the tuft over his forehead. */ hair: number
  /** The ball, from where he stands, how large it is (0 = he has none) and how far it has rolled. */
  ball: { x: number; y: number; z: number; size: number }
}
const turn = (): Turn => ({ p: 0, w: 0, r: 0 }),
  arm = (): Arm => ({
    ...{ f: 0, o: 0.16, t: 0.1, e: 0.25, hi: 0, ht: 0, hf: 0, grip: 0.3, thumb: 0 },
    ...{ k: 0, x: 0, y: 0, z: 0, ex: 0.4, ey: 0, ez: -1 },
  }),
  foot = (): Foot => ({ x: 0.1, y: 0, z: 0.1, p: 0, out: 0.2, toes: 0, knee: 0.15, r: 0 })
/** Standing straight, looking ahead, one corner of the mouth up. */
export const still = (): Pose => ({
  hips: { x: 0, y: -0.012, z: 0, ...turn() },
  ...{ spine: turn(), chest: turn(), head: turn() },
  arms: [arm(), arm()],
  feet: [foot(), foot()],
  face: {
    ...{ browL: 0, browR: 0, slantL: 0, slantR: 0, lidL: 0.25, lidR: 0.25, x: 0, y: 0 },
    ...{ smirk: 1, grin: 0, puff: 0, arcs: 0 },
  },
  hair: 0,
  ball: { x: 0, y: 0, z: 0, size: 0 },
})
type Tree = { [k: string]: number | Tree }
/** `out` becomes `a`, or something between `a` and `b`. */
export function mix(out: Pose, a: Pose, b: Pose = a, k = 0) {
  const go = (o: Tree, p: Tree, q: Tree) => {
    for (const n in o) {
      const v = p[n]
      if (typeof v === 'number') o[n] = v + ((q[n] as number) - v) * k
      else go(o[n] as Tree, v, q[n] as Tree)
    }
  }
  go(out as unknown as Tree, a as unknown as Tree, b as unknown as Tree)
  return out
}
const ZERO = still()
/** Back to standing straight, before a move writes into it. */
export const clear = (p: Pose) => mix(p, ZERO)

/** Left becomes right: whoever can do something with one foot can do it with the other. */
export function swap(p: Pose) {
  for (const t of [p.hips, p.spine, p.chest, p.head]) {
    t.w = -t.w
    t.r = -t.r
  }
  p.hips.x = -p.hips.x
  p.ball.x = -p.ball.x
  for (const l of [p.arms, p.feet] as [object, object][]) l.reverse()
  for (const f of p.feet) f.r = -f.r
  const f = p.face
  f.x = -f.x
  for (const n of ['brow', 'slant', 'lid'] as const) [f[`${n}L`], f[`${n}R`]] = [f[`${n}R`], f[`${n}L`]]
  return p
}

export const soft = (x: number, a = 0, b = 1) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Up and down again between two moments. */
export const bump = (t: number, a: number, b: number) => {
  const k = (t - a) / (b - a)
  return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI) ** 2
}
export type Keys = readonly (readonly [at: number, value: number])[]
/** A curve through given moments: soft, and never further than its points, so nothing swings where it should hold. */
export function curve(t: number, l: Keys) {
  const n = l.length - 1
  if (t <= l[0][0]) return l[0][1]
  if (t >= l[n][0]) return l[n][1]
  let i = 0
  while (l[i + 1][0] < t) i++
  const slope = (j: number) => (l[j + 1][1] - l[j][1]) / (l[j + 1][0] - l[j][0]),
    lean = (j: number) => {
      if (!j || j === n) return 0
      const [a, b] = [slope(j - 1), slope(j)]
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    },
    long = l[i + 1][0] - l[i][0],
    k = (t - l[i][0]) / long,
    [k2, k3] = [k * k, k * k * k]
  return (
    l[i][1] * (2 * k3 - 3 * k2 + 1) +
    lean(i) * long * (k3 - 2 * k2 + k) +
    l[i + 1][1] * (3 * k2 - 2 * k3) +
    lean(i + 1) * long * (k3 - k2)
  )
}
/** Something soft that follows: it lags behind, swings over, and comes to rest. */
export class Spring {
  at = 0
  private v = 0
  constructor(
    private stiff: number,
    private damp: number,
  ) {}
  step(secs: number, to: number) {
    // short steps, or it would explode after a long picture
    for (let left = Math.min(secs, 0.1); left > 1e-6; ) {
      const d = Math.min(left, 1 / 120)
      this.v += ((to - this.at) * this.stiff - this.v * this.damp) * d
      this.at += this.v * d
      left -= d
    }
    return this.at
  }
}
