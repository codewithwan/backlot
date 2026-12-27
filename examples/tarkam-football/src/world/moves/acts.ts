/** What somebody does for a moment while he plays: shoot, pass, tackle, dive, trick. Each one is laid over what he does anyway, so he never has to
    stop for it. All of them are written for his right side: `swap` makes the left one. */
import type { Sizes } from '../body/bones'
import { bump, curve, type Keys, lerp, type Pose, soft } from '../body/pose'
import { ankle, back, kneels, over, strain, to, up, type Way } from './parts'
import { type Skill, SKILLS } from './skills'

export type Act = 'shoot' | 'pass' | 'poke' | 'slide' | 'trip' | 'feint' | 'spin' | 'dive' | 'scoop' | 'hold' | 'throw' | 'aloft' | 'toss' | 'fall' | 'wings' | 'knees' | 'hop' | 'sad' | 'ouch' | 'cut' | 'catch' | Skill
function shoot(p: Pose, t: number, z: Sizes, hard: number) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.62, 0.06, 0.2),
    [L, R] = p.feet,
    [aL, aR] = p.arms,
    big = lerp(0.8, 1.25, hard),
    o = p.hips.z,
    // hit hard, it takes him off the ground
    hop = 0.13 * soft(hard, 0.35, 0.9) * bump(t, 0.2, 0.46)
  ankle(
    ...([R, z, k] as const),
    c([[0, 0.12], [0.09, 0.19], [0.17, 0.09], [0.33, -0.1], [0.62, 0.06]]),
    c([[0, 0.2], [0.09, 0.2 + 0.22 * big], [0.17, 0.17], [0.33, 0.17 + 0.25 * big], [0.45, 0.28], [0.62, 0.1]]),
    o + c([[0, -0.2], [0.09, -0.48 * big], [0.17, 0.2], [0.24, 0.45], [0.33, 0.58 * big], [0.45, 0.42], [0.62, 0.1]]),
    c([[0, 0.8], [0.09, 1.5], [0.17, 0.95], [0.33, 0], [0.62, 0]]),
  )
  to(R, k, { knee: 0.2, out: 0.1 })
  to(L, k, { knee: 0.12 })
  p.hips.y -= 0.12 * k * bump(t, -0.04, 0.24)
  p.hips.y += hop
  L.y += hop
  R.y += hop
  to(p.hips, k, {
    w: big * c([[0, 0], [0.09, -0.55], [0.17, 0.05], [0.33, 0.55], [0.62, 0]]),
    r: c([[0, 0], [0.1, -0.2], [0.33, -0.3], [0.62, 0]]),
    p: c([[0, 0.1], [0.09, 0.14], [0.2, -0.12], [0.33, -0.28], [0.62, 0.05]]),
  })
  to(p.spine, k, { p: c([[0, 0.05], [0.09, -0.1], [0.22, 0.2], [0.4, 0.2], [0.62, 0.05]]), w: big * c([[0, 0], [0.09, 0.3], [0.33, -0.35], [0.62, 0]]), r: 0 })
  to(p.chest, k, { p: c([[0, 0.05], [0.1, -0.16], [0.24, 0.2], [0.62, 0]]), w: big * c([[0, 0], [0.1, 0.45], [0.33, -0.45], [0.62, 0]]), r: 0 })
  to(p.head, k, { p: c([[0, 0.2], [0.2, 0.25], [0.4, 0], [0.62, 0]]), w: -(p.hips.w + p.spine.w + p.chest.w) * 0.85, r: -p.hips.r * 0.8 })
  to(aL, k, { f: c([[0, 0], [0.1, 0.1], [0.33, 0.7], [0.62, 0]]), o: c([[0, 0.5], [0.1, 1.35], [0.33, 0.5], [0.62, 0.3]]), e: c([[0, 0.5], [0.33, 0.9], [0.62, 0.6]]), k: 0, grip: 0.2 })
  to(aR, k, { f: c([[0, 0], [0.1, 0.5], [0.33, -0.7], [0.62, 0]]), o: 0.55, e: 0.6, k: 0, grip: 0.2 })
  if (hard > 0.4) strain(p, k)
}
/** With the inner side of the foot, short and flat. */
function pass(p: Pose, t: number, z: Sizes, hard: number) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.46, 0.06, 0.18),
    R = p.feet[1],
    big = lerp(0.8, 1.2, hard),
    o = p.hips.z
  ankle(
    ...([R, z, k] as const),
    c([[0, 0.1], [0.14, 0.11], [0.28, 0.02], [0.46, 0.07]]),
    c([[0, 0.14], [0.07, 0.2], [0.14, 0.14], [0.26, 0.2], [0.46, 0.1]]),
    o + big * c([[0, -0.1], [0.07, -0.26], [0.14, 0.18], [0.26, 0.38], [0.46, 0.1]]),
    c([[0, 0.3], [0.07, 0.4], [0.14, 0], [0.46, 0]]),
  )
  to(R, k, { out: c([[0, 0.2], [0.12, 1.05], [0.24, 0.95], [0.46, 0.1]]), knee: 0.75 })
  p.hips.y -= 0.03 * k
  to(p.hips, k, { w: c([[0, 0], [0.07, -0.2], [0.26, 0.25], [0.46, 0]]), r: -0.08 })
  to(p.arms[0], k, { o: 0.75, f: 0.15, e: 0.5, k: 0 })
  to(p.arms[1], k, { o: 0.5, f: -0.25, e: 0.5, k: 0 })
}
/** One long low step, the foot far out in front: the ball is taken from somebody else. */
function poke(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.55, 0.05, 0.24),
    o = p.hips.z,
    [L, R] = p.feet,
    deep = c([[0, 0], [0.13, 1], [0.27, 0.9], [0.55, 0]])
  ankle(R, z, k, 0.03, c([[0, 0.16], [0.08, 0.2], [0.16, 0.12], [0.3, 0.11], [0.55, 0.1]]), o + c([[0, 0.05], [0.14, 0.66], [0.27, 0.6], [0.55, 0.1]]), -0.3)
  // the other leg stays behind, on its toes
  ankle(L, z, k * 0.85, 0.13, 0.17, o - 0.42 * deep, 0.75)
  to(R, k, { knee: 0.1 })
  to(L, k, { knee: 0.4 })
  p.hips.y -= 0.24 * k * deep
  p.hips.z += 0.12 * k * deep
  to(p.hips, k, { p: 0.2, w: 0.45, r: 0 })
  to(p.spine, k, { p: 0.16, w: -0.12 })
  to(p.chest, k, { p: 0.16, w: -0.2 })
  to(p.head, k, { p: -0.12, w: -0.15 })
  to(p.arms[0], k, { o: 1.25, f: 0.55, e: 0.35, k: 0, grip: 0.1 })
  to(p.arms[1], k, { o: 1.05, f: -0.75, e: 0.45, k: 0, grip: 0.1 })
  strain(p, k)
}
/** On his left hip through the dust, the right leg long in front. */
function slide(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 1, 0.16, 0.36),
    [L, R] = p.feet
  to(p.hips, k, { y: -0.53, p: -0.62, r: -0.35, w: -0.3, z: -0.05, x: 0 })
  to(p.spine, k, { p: 0.22, r: 0.12, w: 0.1 })
  to(p.chest, k, { p: 0.2, r: 0.1, w: 0.12 })
  to(p.head, k, { p: 0.25, w: 0.1, r: 0.1 })
  ankle(R, z, k, 0.1, c([[0, 0.16], [0.2, 0.15], [0.7, 0.13], [1, 0.1]]), 0.5, -0.95)
  // the other one lies folded under him
  ankle(L, z, k, 0.12, 0.12, 0.2, 0.9)
  to(L, k, { knee: 1.6, out: 0.9 })
  to(R, k, { knee: 0.1, out: 0.05 })
  // one hand on the ground behind him, the other one up
  to(p.arms[0], k, { f: -0.95, o: 0.5, e: 0.2, k: 0, grip: 0 })
  to(p.arms[1], k, { f: 0.4, o: 1.25, e: 0.4, k: 0, grip: 0.1 })
  strain(p, k)
}
/** Somebody took the ball, or he fell for a trick: he staggers, and catches himself. */
function trip(p: Pose, t: number) {
  const k = over(t, 0.75, 0.1, 0.35),
    q = Math.sin(t * 17) * (1 - t / 0.75)
  p.hips.y -= 0.12 * k
  to(p.hips, k, { p: 0.34, r: 0.12 * q })
  to(p.spine, k, { p: 0.2 })
  to(p.head, k, { p: -0.35 })
  p.arms.forEach((a, i) => to(a, k, { o: 1.15 + 0.3 * q * (i ? -1 : 1), f: 0.35 - 0.5 * q * (i ? -1 : 1), e: 0.35, k: 0, grip: 0 }))
  Object.assign(p.face, { browL: 0.9, browR: 0.9, grin: 0 })
}
/** The body goes one way and he the other. */
function feint(p: Pose, t: number) {
  const k = over(t, 0.55, 0.06, 0.2),
    way = curve(t, [[0, 0], [0.16, -1], [0.36, 1], [0.55, 0]])
  p.hips.x += 0.2 * way * k
  p.hips.y -= 0.11 * k
  p.hips.r -= 0.22 * way * k
  p.hips.w += 0.3 * way * k
  p.chest.r -= 0.3 * way * k
  p.chest.w += 0.35 * way * k
  p.head.r += 0.35 * way * k
  p.head.w -= 0.5 * way * k
  p.arms.forEach((a) => to(a, k, { o: 0.9, f: 0.1, e: 0.7, k: 0 }))
}
/** Once around himself with the ball: whoever moves him turns him. */
function spin(p: Pose, t: number) {
  const k = over(t, 0.55, 0.06, 0.16)
  p.hips.y -= 0.06 * k
  to(p.hips, k, { r: 0.12, p: 0.08 })
  p.arms.forEach((a, i) => to(a, k, { o: i ? 0.5 : 1.15, f: i ? 0.7 : 0.1, e: i ? 1.1 : 0.4, k: 0 }))
}
/** Through the air to his right, flat over the ground, over his shoulder onto his knees, and only then up again. `hard` = how high the ball comes, 0 to 1. */
function dive(p: Pose, t: number, z: Sizes, hard: number) {
  const c = (l: Keys) => curve(t, l),
    [L, R] = p.feet
  kneels(p, soft(t, 0.5, 0.7) * (1 - soft(t, 1.62, 2.15)), z, 0.25 * (1 - soft(t, 1.1, 1.5)))
  const k = soft(t, 0, 0.13) * (1 - soft(t, 0.98, 1.42)),
    // he bounces once where he lands
    land = 0.07 * bump(t, 0.52, 0.74),
    roll = c([[0, 0], [0.12, 0.35], [0.3, 1.35], [0.55, 1.55], [0.7, 1.42], [1, 1.5], [1.42, 0.5]]),
    high = c([[0, -0.1], [0.12, -0.2], [0.27, lerp(-0.42, -0.12, hard)], [0.42, lerp(-0.55, -0.4, hard)], [0.52, -0.56], [1, -0.56], [1.42, -0.36]]) + land,
    long = 0.56,
    y = 0.7055 + high,
    [sin, cos] = [Math.sin(roll), Math.cos(roll)],
    // what he caught comes to his chest, and his knees come up to it
    curl = soft(t, 0.62, 0.95)
  to(p.hips, k, { y: high, r: roll, p: 0.35 * curl, w: 0.3 * curl, x: 0, z: 0 })
  to(p.spine, k, { p: -0.08 + 0.4 * curl, r: 0.08, w: 0 })
  to(p.chest, k, { p: -0.05 + 0.3 * curl, r: 0.08, w: 0 })
  to(p.head, k, { p: 0.15 * curl, r: -0.25, w: -0.15 })
  // the legs trail behind, in one line with him, and kick once when he lands
  for (const [i, f] of [L, R].entries()) {
    const side = i ? -1 : 1,
      gap = 0.09 * side,
      reach = long * (i ? 0.9 : 1) * (1 - 0.35 * curl),
      x = gap * cos + reach * sin,
      h = Math.max(0.1, y - reach * cos + gap * sin) + (i ? 0.05 : 0.2) * bump(t, 0.46, 0.8)
    f.x = lerp(f.x, side * x, k)
    f.y = lerp(f.y, h - up(z) * cos * 0.4, k)
    f.z = lerp(f.z, (i ? 0.1 : -0.02) + 0.16 * curl, k)
    to(f, k, { p: 0.5, r: roll, toes: 0, out: 0, knee: 0.1 })
  }
  // both hands far over his head, where the ball is
  p.arms.forEach((a, i) => to(a, k, { k: 0, f: 2.75 - 1.5 * curl, o: i ? 0.1 : 0.22, t: 0, e: 0.12 + 0.9 * curl, grip: 0.05 }))
  strain(p, k * (1 - curl))
}
/** Flat on his face, a moment to understand it, and up over his hands and a knee. */
function fall(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l)
  kneels(p, soft(t, 0.4, 0.6) * (1 - soft(t, 1.35, 1.75)), z)
  const k = soft(t, 0, 0.1) * (1 - soft(t, 0.85, 1.25)),
    flat = c([[0, 0.35], [0.26, 1.3], [0.4, 1.52], [0.8, 1.45], [1.25, 0.8]]),
    push = soft(t, 0.62, 0.95),
    y = c([[0, -0.08], [0.14, -0.14], [0.34, -0.5], [0.42, -0.585], [0.5, -0.54], [0.6, -0.585], [0.85, -0.56], [1.25, -0.36]])
  to(p.hips, k, { x: 0, y, z: 0, p: flat, r: 0.14 * Math.sin(t * 9) * (1 - soft(t, 0.4, 0.7)), w: 0 })
  to(p.spine, k, { p: -0.12 - 0.3 * push, r: 0, w: 0 })
  to(p.chest, k, { p: -0.1 - 0.25 * push, r: 0, w: 0 })
  to(p.head, k, { p: c([[0, -0.3], [0.3, -0.9], [0.44, -0.35], [0.62, -0.5], [0.9, -0.85]]), r: 0.2 * soft(t, 0.4, 0.5), w: 0.5 * bump(t, 0.6, 1.1) })
  for (const [i, f] of p.feet.entries()) {
    // his heels fly up when he lands
    const kick = (i ? 0.26 : 0.4) * bump(t, 0.2, 0.62)
    ankle(f, z, k, 0.1 + 0.03 * i, 0.12 + kick, -c([[0, 0.25], [0.3, 0.5], [0.45, 0.56], [1.25, 0.4]]) + 0.12 * kick, 1.35)
    to(f, k, { knee: 0.15, out: 0.15, r: 0 })
  }
  p.arms.forEach((a, i) => to(a, k, { k: 0, f: c([[0, 0.9], [0.2, 2.5], [0.42, 2.75], [0.62, 2.4], [0.95, 1.5]]), o: 0.35 + (i ? 0.12 : 0), t: 0, e: c([[0, 0.4], [0.25, 0.15], [0.42, 0.5], [0.95, 0.5]]), grip: 0 }))
  strain(p, k)
}
/** Down on one knee behind the ball, both arms around it, and up again with it. */
function scoop(p: Pose, t: number, z: Sizes) {
  kneels(p, soft(t, 0, 0.12) * (1 - soft(t, 0.75, 1.15)), z, 0.2 * (1 - soft(t, 0.3, 0.55)))
  const k = soft(t, 0, 0.1) * (1 - soft(t, 0.4, 0.7))
  p.arms.forEach((a) => to(a, k, { k: 0, f: 1.15, o: 0.05, e: 0.25, t: 0, grip: 0.1 }))
}
/** The ball in both arms before his chest. */
function hold(p: Pose, t: number) {
  hugs(p, over(t, 9, 0.12, 0.15))
}
export function hugs(p: Pose, k: number) {
  p.arms.forEach((a) => to(a, k, { k: 1, x: 0.1, y: 0.4, z: 0.27, ex: 0.9, ey: -0.4, ez: -0.2, grip: 0.1, hi: 0.3 }))
  to(p.head, k, { p: 0.02 })
}
/** Out of the right hand, as far as he can. */
function fling(p: Pose, t: number) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.6, 0.08, 0.2)
  to(p.arms[1], k, { k: 0, f: c([[0, 0.4], [0.16, 3.3], [0.32, 1.5], [0.45, 0.3]]), o: 0.35, e: c([[0, 1.3], [0.16, 1.3], [0.3, 0.1]]), grip: c([[0, 0.6], [0.24, 0.6], [0.3, 0]]) })
  to(p.arms[0], k, { k: 0, f: c([[0, 0.8], [0.16, 1.4], [0.34, -0.3]]), o: 0.4, e: 0.5 })
  to(p.chest, k, { w: c([[0, 0], [0.16, -0.5], [0.34, 0.4], [0.6, 0]]), p: c([[0, 0], [0.16, -0.2], [0.34, 0.25], [0.6, 0]]) })
}
/** Both hands high over his head with the ball, until he throws it in. */
function aloft(p: Pose, t: number) {
  const k = over(t, 9, 0.2, 0.15),
    sway = Math.sin(t * 2.6)
  p.arms.forEach((a) => to(a, k, { k: 0, f: 2.72 + 0.05 * sway, o: 0.1, t: 0, e: 0.62, grip: 0.1 }))
  to(p.spine, k, { p: -0.07 + 0.02 * sway })
  to(p.chest, k, { p: -0.1 })
  to(p.head, k, { p: 0.05 })
}
/** Both hands go up to meet a ball that comes, and give way with it. */
function gets(p: Pose, t: number) {
  const k = over(t, 1.4, 0.24, 0.12),
    give = soft(t, 0.5, 0.75)
  p.arms.forEach((a) => to(a, k, { k: 0, f: 1.75 - 0.35 * give, o: 0.12, t: 0, e: 0.45 + 0.65 * give, grip: 0.05, hi: 0.15 }))
  p.hips.y -= 0.05 * k * (1 - give)
  to(p.spine, k, { p: 0.06 - 0.1 * give })
  to(p.head, k, { p: -0.12 })
}
/** Back like a bow, and then over his head with both hands. */
function toss(p: Pose, t: number) {
  const c = (l: Keys) => curve(t, l),
    k = over(t, 0.7, 0.03, 0.24)
  p.arms.forEach((a) => to(a, k, { k: 0, f: c([[0, 2.72], [0.14, 3.15], [0.26, 2.1], [0.36, 1.05], [0.7, 0.3]]), o: 0.1, t: 0, e: c([[0, 0.62], [0.14, 1.35], [0.26, 0.2], [0.7, 0.4]]), grip: c([[0, 0.1], [0.24, 0.1], [0.3, 0]]) }))
  to(p.hips, k, { p: c([[0, 0], [0.14, -0.16], [0.3, 0.3], [0.7, 0]]) })
  to(p.spine, k, { p: c([[0, -0.07], [0.14, -0.3], [0.3, 0.32], [0.7, 0.05]]) })
  to(p.chest, k, { p: c([[0, -0.1], [0.14, -0.32], [0.3, 0.3], [0.7, 0]]) })
  to(p.head, k, { p: c([[0, 0.05], [0.14, 0.2], [0.3, -0.35], [0.7, 0]]) })
  // the back foot drags after him
  p.feet[1].z -= 0.2 * k
  p.feet[1].p = lerp(p.feet[1].p, 0.6, k * soft(t, 0.12, 0.3))
  strain(p, k)
}
/** He runs with his arms wide like a plane, and leans to one side and the other. */
function wings(p: Pose, t: number) {
  const k = over(t, 2.4, 0.25, 0.2),
    way = Math.sin(t * 4.4)
  p.hips.r += 0.2 * way * k
  to(p.spine, k, { p: 0.1, r: 0.16 * way })
  to(p.chest, k, { p: -0.12, r: 0.26 * way, w: 0.15 * way })
  to(p.head, k, { p: -0.22, r: -0.3 * way })
  p.arms.forEach((a, i) => to(a, k, { k: 0, f: 0.1 + 0.12 * Math.sin(t * 13 + i * 2), o: 1.5 + 0.3 * way * (i ? 1 : -1), t: 0, e: 0.1, hi: 0, grip: 0 }))
  shouts(p, k)
}
const shouts = (p: Pose, k: number) => {
  if (k > 0.3) Object.assign(p.face, { grin: 1, smirk: 0, puff: 0, arcs: 0, browL: 0.8, browR: 0.8, slantL: 0, slantR: 0, lidL: 0.05, lidR: 0.05 })
}
/** On both knees through the dust, bent back, arms wide; then he beats the air with his fists, and gets up. */
function knees(p: Pose, t: number, z: Sizes) {
  const c = (l: Keys) => curve(t, l),
    k = soft(t, 0, 0.2) * (1 - soft(t, 1.75, 2.2)),
    pump = Math.sin(t * 15) * soft(t, 0.85, 1) * (1 - soft(t, 1.6, 1.75))
  to(p.hips, k, { x: 0, y: c([[0, -0.2], [0.22, -0.36], [0.34, -0.33], [1.6, -0.35]]), z: 0, p: c([[0, 0.1], [0.3, -0.3], [0.75, -0.22], [1, 0.1]]), r: 0, w: 0 })
  to(p.spine, k, { p: c([[0, 0], [0.3, -0.24], [0.8, -0.2], [1, 0.12]]), r: 0, w: 0 })
  to(p.chest, k, { p: c([[0, 0], [0.3, -0.26], [0.8, -0.2], [1, 0.08]]) + 0.07 * pump, r: 0, w: 0.12 * pump })
  to(p.head, k, { p: c([[0, 0], [0.3, -0.3], [0.8, -0.3], [1.05, -0.1]]) - 0.08 * pump, r: 0, w: 0 })
  p.feet.forEach((f) => {
    ankle(f, z, k, 0.13, 0.12, -0.26, 1.42)
    to(f, k, { knee: 0.3, out: 0.12, r: 0 })
  })
  p.arms.forEach((a, i) => {
    const s = i ? -1 : 1
    to(a, k, { k: 0, f: c([[0, 0], [0.3, 0.35], [0.8, 0.3], [1.05, 1.3]]) + 0.35 * pump * s, o: c([[0, 0.6], [0.3, 1.75], [0.8, 1.7], [1.05, 0.45]]), t: 0, e: c([[0, 0.4], [0.3, 0.12], [0.85, 0.2], [1.05, 1.5]]) - 0.4 * pump * s, grip: c([[0, 0], [0.8, 0], [0.95, 1]]) })
  })
  shouts(p, k)
}
/** Jumps up and down with both arms in the air, and shouts. */
function hop(p: Pose, t: number) {
  const k = over(t, 1.62, 0.12, 0.14),
    q = (t / 0.405) % 1,
    fly = 4 * q * (1 - q),
    down = (1 - fly) ** 3
  // straight, and not ready for anything any more
  p.hips.y = lerp(p.hips.y, -0.03, k)
  to(p.hips, k, { p: 0.02, w: 0 })
  to(p.spine, k, { p: 0.1 * down - 0.04 })
  to(p.chest, k, { p: -0.08 })
  p.hips.y += (0.22 * fly - 0.1 * down) * k
  for (const [i, f] of p.feet.entries()) {
    f.y += 0.2 * fly * k + (i ? 0.07 : 0.03) * fly * k
    f.p = lerp(f.p, 0.75 * fly, k)
    f.knee += 0.2 * down * k
  }
  p.spine.r += 0.12 * Math.sin(t * 7.75) * k
  to(p.head, k, { p: -0.2 })
  p.arms.forEach((a, i) => to(a, k, { k: 0, f: 2.7 + 0.2 * fly, o: 0.85 + 0.18 * Math.sin(t * 9 + i * 2), t: 0, e: 0.55 - 0.4 * fly, grip: i ? 0.9 : 0 }))
  shouts(p, k)
}
/** They have lost one: hands on the head, or down on the heels, or on the knees with the fists in the dust. `hard` says which. */
function sad(p: Pose, t: number, z: Sizes, hard: number) {
  const k = over(t, 5, 0.45, 0.5),
    no = Math.sin(t * 3.4)
  if (hard < 0.25) {
    p.hips.y -= 0.03 * k
    to(p.hips, k, { p: -0.04, r: 0.05 * no })
    to(p.spine, k, { p: -0.08 + 0.22 * soft(t, 1.4, 2.4), r: 0 })
    to(p.chest, k, { p: -0.08 + 0.16 * soft(t, 1.4, 2.4), w: 0.1 * no })
    to(p.head, k, { p: -0.18 + 0.55 * soft(t, 1.4, 2.4), w: 0.24 * no * soft(t, 1.8, 2.6), r: 0 })
    p.arms.forEach((a) => to(a, k, { k: 1, x: 0.13, y: 0.3, z: 0.02, ex: 1, ey: 0.25, ez: 0.35, grip: 0.15, hi: 0.3 }))
  } else if (hard < 0.75) {
    // on his heels, arms on his knees, his head sinks
    to(p.hips, k, { x: 0, y: -0.42, z: -0.12, p: 0.42, r: 0, w: 0 })
    to(p.spine, k, { p: 0.42, r: 0, w: 0 })
    to(p.chest, k, { p: 0.24 + 0.03 * Math.sin(t * 2.4), r: 0, w: 0 })
    to(p.head, k, { p: -0.25 + 0.5 * soft(t, 0.7, 1.6), w: 0.16 * no, r: 0 })
    p.feet.forEach((f) => {
      ankle(f, z, k, 0.15, up(z) + 0.05, 0.03, 0.4)
      to(f, k, { knee: 0.7, out: 0.4 })
    })
    p.arms.forEach((a) => to(a, k, { k: 0, f: 1.05, o: 0.42, t: 0.3, e: 0.75, grip: 0.2 }))
  } else {
    const beat = bump(t % 0.9, 0.1, 0.5) * soft(t, 0.8, 1) * (1 - soft(t, 3, 3.3))
    to(p.hips, k, { x: 0, y: -0.36, z: 0, p: 0.32, r: 0, w: 0 })
    to(p.spine, k, { p: 0.34, r: 0, w: 0 })
    to(p.chest, k, { p: 0.28 - 0.14 * beat, r: 0, w: 0 })
    to(p.head, k, { p: 0.12 - 0.3 * beat, w: 0.12 * no, r: 0 })
    p.feet.forEach((f) => {
      ankle(f, z, k, 0.12, 0.12, -0.26, 1.42)
      to(f, k, { knee: 0.25, out: 0.12 })
    })
    p.arms.forEach((a, i) => to(a, k, { k: 0, f: 0.75 + (i ? 1.2 : 0) * beat, o: 0.28, t: 0, e: 0.3 + (i ? 0.7 : 0) * beat, grip: 0.9 }))
  }
  if (k > 0.3) Object.assign(p.face, { grin: 0, smirk: 0, puff: 0, arcs: 0, browL: 0.7, browR: 0.7, slantL: -0.8, slantR: -0.8, lidL: 0.4, lidR: 0.4 })
}
/** So near! Both hands to his head, bent back. */
function ouch(p: Pose, t: number) {
  const k = over(t, 1.3, 0.22, 0.35)
  p.hips.y -= 0.06 * k
  to(p.hips, k, { p: -0.08 })
  to(p.spine, k, { p: -0.14 + 0.35 * soft(t, 0.6, 1) })
  to(p.chest, k, { p: -0.12 + 0.2 * soft(t, 0.6, 1) })
  to(p.head, k, { p: -0.3 + 0.6 * soft(t, 0.6, 1) })
  p.arms.forEach((a) => to(a, k, { k: 1, x: 0.13, y: 0.3, z: 0.02, ex: 1, ey: 0.25, ez: 0.35, grip: 0.15, hi: 0.3 }))
  if (k > 0.3) Object.assign(p.face, { grin: 0, smirk: 0, puff: 1, arcs: 1, browL: 0.8, browR: 0.8, slantL: -0.6, slantR: -0.6 })
}
/** He turns sharply to his left with the ball: down on the outer leg, the inner arm out, and off. */
function cut(p: Pose, t: number) {
  const k = bump(t, 0, 0.42)
  p.hips.y -= 0.13 * k
  p.hips.x += 0.05 * k
  p.hips.r -= 0.1 * k
  p.spine.r += 0.1 * k
  p.chest.w += 0.3 * k
  p.chest.r -= 0.12 * k
  p.head.w += 0.3 * k
  p.head.r += 0.2 * k
  p.feet[1].x += 0.16 * k
  p.feet[1].knee += 0.2 * k
  to(p.arms[0], k, { o: 1.1, f: -0.2, e: 0.4, k: 0 })
  to(p.arms[1], k, { o: 1.25, f: 0.5, e: 0.3, k: 0 })
}
export const ACTS: Record<Act, Way> = {
  shoot: { secs: 0.62, hit: 0.17, stands: true, put: shoot },
  pass: { secs: 0.46, hit: 0.14, stands: true, put: pass },
  poke: { secs: 0.55, hit: 0.15, stands: true, put: poke },
  slide: { secs: 1, hit: 0.22, put: slide },
  trip: { secs: 0.75, hit: 0, put: trip },
  ...SKILLS,
  feint: { secs: 0.55, hit: 0, free: true, put: feint },
  spin: { secs: 0.55, hit: 0, free: true, put: spin },
  dive: { secs: 2.15, hit: 0.28, put: dive },
  scoop: { secs: 1.15, hit: 0.15, put: scoop },
  hold: { secs: 9, hit: 0, put: hold },
  throw: { secs: 0.6, hit: 0.28, put: fling },
  aloft: { secs: 9, hit: 0, put: aloft },
  catch: { secs: 1.4, hit: 0.6, put: gets },
  toss: { secs: 0.7, hit: 0.25, put: toss },
  fall: { secs: 1.75, hit: 0, put: fall },
  wings: { secs: 2.4, hit: 0, put: wings },
  knees: { secs: 2.2, hit: 0, put: knees },
  hop: { secs: 1.62, hit: 0, put: hop },
  sad: { secs: 5, hit: 0, head: true, put: sad },
  ouch: { secs: 1.3, hit: 0, head: true, put: ouch },
  cut: { secs: 0.42, hit: 0, put: cut },
}
