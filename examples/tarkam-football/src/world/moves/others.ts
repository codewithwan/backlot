/** How the others stand, and how they are glad. Each of them is somebody: what he does with his hands and his weight says who. */
import { bump, curve, type Foot, type Keys, type Pose, soft } from '../body/pose'
import type { Style } from './style'

const TURN = Math.PI * 2
const wave = (t: number, secs: number, at = 0) => Math.sin((t / secs + at) * TURN)
/** Feet beside each other, so wide, one a little in front. */
function feet(p: Pose, wide: number, ahead = 0.03, out = 0.3) {
  p.feet.forEach((f, i) => Object.assign(f, { x: wide, y: 0, z: 0.09 + (i ? -ahead : ahead), p: 0, out, toes: 0, knee: 0.25 }))
}
/** Weight on one leg: -1 his right one, 1 his left one. */
function lean(p: Pose, k: number, much = 1) {
  Object.assign(p.hips, { x: 0.045 * k * much, r: -0.075 * k * much })
  p.spine.r = 0.075 * k * much
  p.chest.r = 0.045 * k * much
  p.head.r = -0.05 * k * much
}
const breathe = (p: Pose, t: number, secs = 3.2) => {
  p.chest.p -= 0.02 * wave(t, secs)
  p.hips.y += 0.003 * wave(t, secs)
}
const HIP = { k: 1, x: 0.235, y: 0.09, z: 0.02, ex: 1, ey: 0.1, ez: -0.7, hi: -0.75, ht: 0.3, hf: 0.3, grip: 0.8 }
/** Both feet jump: how high he is, and how deep he goes before and after. */
function jump(t: number, from: number, secs: number, high: number) {
  const k = (t - from) / secs,
    air = k > 0 && k < 1 ? 4 * k * (1 - k) * high : 0,
    deep = bump(t, from - 0.34, from + 0.04) + 0.9 * bump(t, from + secs - 0.03, from + secs + 0.36)
  return { air, deep, k: bump(k, 0, 1) }
}
function fly(p: Pose, j: ReturnType<typeof jump>, tuck = 0.1) {
  p.hips.y += j.air - 0.13 * j.deep
  p.hips.p += 0.22 * j.deep
  p.spine.p += 0.16 * j.deep
  p.head.p -= 0.25 * j.deep
  p.feet.forEach((f: Foot, i) => {
    f.y += j.air + tuck * j.k * (i ? 1 : 0.55)
    f.p += j.k * 0.75
    f.z -= tuck * j.k * (i ? 0.9 : 0.4)
  })
}
const glad = (p: Pose, laugh = 0) => Object.assign(p.face, { grin: 1, smirk: 0, arcs: laugh, browL: 0.6, browR: 0.6, lidL: 0.15, lidR: 0.15 })
const calm = (p: Pose, t: number, slow = 5.1) => {
  p.face.x = 0.4 * wave(t, slow, 0.1)
  p.head.w += 0.16 * wave(t, slow)
}

// ---------- Udin: heavy, sure of himself, and always just had something to eat
export const udin: Style = {
  ...{ long: 4.8, swing: 0.8, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const rock = wave(t, 4.3),
      q = t % 7.4,
      stroke = soft(q, 3.6, 4.15) * (1 - soft(q, 5.6, 6.1)),
      rub = wave(q, 0.62)
    feet(p, 0.15, 0.02, 0.5)
    Object.assign(p.hips, { y: -0.014, p: -0.06, x: 0.012 * rock })
    p.spine.p = -0.07
    p.chest.p = -0.03
    p.head.p = 0.1 - 0.04 * stroke
    calm(p, t, 6.3)
    p.head.w *= 1 - stroke
    breathe(p, t, 3.9)
    Object.assign(p.arms[0], HIP, { x: 0.27, y: 0.1, z: 0.08 })
    Object.assign(p.arms[1], { f: 0.05, o: 0.34, t: 0.3, e: 0.42, grip: 0.45 })
    // rubs his full belly
    Object.assign(p.arms[1], { k: stroke, x: 0.05 + 0.03 * rub, y: 0.12 + 0.03 * wave(q, 0.62, 0.25), z: 0.27, ex: 1, ey: -0.2, ez: -0.3 })
    p.arms[1].hi = 0.3 * stroke
    p.arms[1].grip = 0.45 - 0.35 * stroke
    Object.assign(p.face, { lidL: 0.36, lidR: 0.36, slantL: 0.25, slantR: 0.25, browR: 0.5 * stroke, smirk: 0.4 })
  },
  // a dance as at a wedding: slow hips, hands turn beside his ears
  cheer(p, time) {
    const t = time % 4.8,
      on = soft(t, 0, 0.5),
      beat = wave(t, 1.2),
      late = wave(t, 1.2, -0.09),
      bob = wave(t, 0.6)
    feet(p, 0.17, 0.02, 0.45)
    Object.assign(p.hips, { x: 0.085 * beat * on, y: -0.07 - 0.02 * bob, r: -0.2 * beat * on, w: 0.2 * late, p: -0.04 })
    p.spine.r = 0.2 * beat
    p.chest.r = 0.12 * late
    p.chest.w = -0.22 * late
    p.head.r = -0.16 * late
    p.head.p = -0.06
    p.feet[0].p = 0.42 * Math.max(0, -beat) * on
    p.feet[1].p = 0.42 * Math.max(0, beat) * on
    for (const f of p.feet) f.toes = f.p
    p.arms.forEach((a, i) => {
      const s = i ? -1 : 1
      Object.assign(a, { k: on, x: 0.4 + 0.03 * late * s, y: 0.6 + 0.07 * late * s, z: 0.05, ex: 1, ey: -0.7, ez: -0.1 })
      Object.assign(a, { ht: 0.9 * wave(t, 1.2, 0.2 + i * 0.5), hi: 0.25, grip: 0.12, o: 0.4, e: 0.9 })
    })
    glad(p, 1)
  },
}
// ---------- Togar: folds his arms, loosens his neck, stands like a wall
export const togar: Style = {
  ...{ long: 4.2, swing: 1.05, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const q = t % 8.2,
      roll = soft(q, 4.2, 4.7) * (1 - soft(q, 6.4, 6.9)),
      a = ((q - 4.4) / 2.2) * TURN
    feet(p, 0.145, 0.04, 0.35)
    lean(p, wave(t, 9.3) > 0 ? soft(wave(t, 9.3), 0, 0.4) : -soft(-wave(t, 9.3), 0, 0.4), 0.7)
    p.hips.y = -0.018
    breathe(p, t, 3.3)
    calm(p, t, 5.7)
    p.head.w *= 1 - roll
    p.head.r += 0.3 * Math.sin(a) * roll
    p.head.p += 0.02 + 0.2 * Math.cos(a) * roll
    p.arms.forEach((m, i) => {
      const pull = 0.012 * wave(t, 3.3, i * 0.25)
      Object.assign(m, { k: 1, x: -0.03, y: (i ? 0.27 : 0.2) + pull, z: i ? 0.245 : 0.2, ex: 1, ey: -0.35, ez: 0.1, hi: 0.1, ht: 0.2, grip: 0.5 })
    })
    Object.assign(p.face, { slantL: 0.35, slantR: 0.35, lidL: 0.3 + 0.55 * roll, lidR: 0.3 + 0.55 * roll, smirk: 0.5 })
  },
  // shows what he has in his arms, once to each side, and roars
  cheer(p, time) {
    const t = time % 4.2,
      c = (l: Keys) => curve(t, l),
      flex = c([[0, 0], [0.35, 1], [3.6, 1], [4.2, 0]]),
      side = c([[0.3, 0], [0.6, 1], [1.6, 1], [1.95, -1], [3.1, -1], [3.5, 0]]),
      pump = Math.abs(wave(t, 0.7)) * flex
    feet(p, 0.21, 0.02, 0.4)
    Object.assign(p.hips, { x: 0.04 * side, y: -0.075 * flex - 0.012 * pump, w: 0.24 * side, p: 0.05 })
    p.chest.w = 0.2 * side
    p.chest.p = -0.14 * flex
    p.spine.p = -0.05 * flex
    p.head.w = 0.2 * side
    p.head.p = -0.1 * flex
    p.arms.forEach((a) => {
      Object.assign(a, { k: flex, x: 0.36, y: 0.6 + 0.02 * pump, z: 0.06, ex: 1, ey: -0.25, ez: 0.02, hi: 0.45 * flex, grip: 0.3 + 0.7 * flex, o: 0.25, e: 0.5 })
    })
    Object.assign(p.face, { grin: 1, smirk: 0, slantL: 0.7, slantR: 0.7, lidL: 0.2, lidR: 0.2 })
  },
}
// ---------- Slamet: always ready, as if the chicken could run any moment
export const slamet: Style = {
  ...{ long: 4.6, swing: 0.95, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const q = t % 5.6,
      clap = bump(q, 3.7, 4.05) + bump(q, 4.05, 4.4),
      sway = wave(t, 2.3)
    feet(p, 0.2, 0.0, 0.38)
    Object.assign(p.hips, { x: 0.035 * sway, y: -0.105 + 0.01 * wave(t, 1.15), p: 0.3, r: -0.03 * sway })
    p.spine.p = 0.1
    p.chest.p = 0.06
    p.head.p = -0.42
    calm(p, t, 4.1)
    breathe(p, t, 2.6)
    p.arms.forEach((a, i) => {
      const s = i ? -1 : 1
      Object.assign(a, { k: 1, x: 0.215 - 0.175 * clap - 0.02 * sway * s, y: 0.21 + 0.02 * wave(t, 1.9, i * 0.3), z: 0.36, ex: 0.9, ey: -0.8, ez: -0.3, hi: -0.1, hf: 0.55, ht: -0.5 + 0.4 * clap, grip: 0.16 })
    })
    Object.assign(p.face, { lidL: 0.08, lidR: 0.08, browL: 0.35, browR: 0.35, smirk: 0.2 })
  },
  // the chicken that got away: he flaps, and struts after it
  cheer(p, time) {
    const t = time % 4.6,
      on = soft(t, 0, 0.35) * (1 - soft(t, 4.2, 4.6)),
      beat = wave(t, 0.92),
      flap = wave(t, 0.46)
    feet(p, 0.14, 0, 0.42)
    Object.assign(p.hips, { y: -0.09 * on - 0.018 * flap, p: 0.24 * on, w: 0.16 * beat, x: 0.05 * beat * on })
    p.spine.p = 0.05
    p.chest.p = -0.12 * on
    // the head goes forward and back like that of a hen
    p.head.p = -0.18 * on + 0.17 * flap * on
    p.head.w = -0.25 * beat
    p.feet.forEach((f, i) => {
      const up = Math.max(0, (i ? 1 : -1) * beat) * on
      f.y = 0.13 * up
      f.p = 0.5 * up
      f.knee = 0.6
    })
    p.arms.forEach((a) => Object.assign(a, { f: -0.1 * on, o: 0.3 + 0.75 * on + 0.34 * flap * on, t: 0.75 * on, e: 0.4 + 1.75 * on, hi: 0.5 * on, grip: 0.2 }))
    glad(p, t > 1 && t < 3.6 ? 1 : 0)
  },
}
// ---------- Epen: light on his feet, shakes his legs out, smiles at everybody
export const epen: Style = {
  ...{ long: 4.4, swing: 1.15, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const hop = Math.abs(wave(t, 1.05)),
      side = wave(t, 2.1),
      q = t % 7,
      wavehand = soft(q, 4.4, 4.8) * (1 - soft(q, 6.1, 6.5))
    feet(p, 0.125, 0.05, 0.25)
    Object.assign(p.hips, { x: 0.035 * side, y: -0.035 + 0.02 * hop, p: 0.03, r: -0.06 * side })
    p.chest.r = 0.05 * side
    p.spine.r = 0.05 * side
    p.head.r = -0.05 * side
    p.feet[0].p = 0.42 * Math.max(0, -side)
    p.feet[1].p = 0.42 * Math.max(0, side)
    for (const f of p.feet) f.toes = f.p
    calm(p, t, 4.7)
    p.arms.forEach((a, i) => Object.assign(a, { f: 0.12 * wave(t, 2.1, i * 0.5), o: 0.24, e: 0.55 + 0.14 * wave(t, 1.05, 0.2), t: 0.2, grip: 0.3, hi: 0.15 * wave(t, 0.52, i * 0.3) }))
    // a small greeting to the people beside the field
    Object.assign(p.arms[0], { k: wavehand, x: 0.33 + 0.045 * wave(t, 0.42) * wavehand, y: 0.6, z: 0.1, ex: 0.7, ey: -1, ez: 0 })
    p.arms[0].hi = (-0.2 + 0.3 * wave(t, 0.42)) * wavehand + p.arms[0].hi * (1 - wavehand)
    p.arms[0].grip = 0.3 - 0.25 * wavehand
    Object.assign(p.face, { smirk: 1 - wavehand, grin: wavehand * 0.8, lidL: 0.16, lidR: 0.16, browL: 0.2 + 0.4 * wavehand, browR: 0.2 + 0.4 * wavehand })
  },
  // an aeroplane that leans into one curve after the other, and a jump
  cheer(p, time) {
    const t = time % 4.4,
      j = jump(t, 0.4, 0.56, 0.32),
      on = soft(t, 1.0, 1.35) * (1 - soft(t, 3.9, 4.3)),
      s = wave(t - 1.1, 1.5) * on,
      late = wave(t - 1.1, 1.5, -0.07) * on,
      run = wave(t, 0.5) * on,
      up = bump(t, 0.3, 1.1)
    feet(p, 0.13, 0.02, 0.2)
    Object.assign(p.hips, { x: 0.06 * s, y: -0.05 * on, p: 0.12 * on, r: 0.24 * s, w: 0.2 * late })
    p.spine.r = 0.1 * s
    p.chest.r = 0.12 * late
    p.head.r = -0.24 * late
    p.feet.forEach((f, i) => {
      const k = Math.max(0, (i ? 1 : -1) * run)
      f.y = 0.09 * k
      f.p = 0.55 * k
    })
    fly(p, j, 0.14)
    p.arms.forEach((a, i) => {
      const w = i ? -1 : 1
      Object.assign(a, { o: 0.25 + 1.22 * on + 2.3 * up + 0.14 * late * w, f: 0.1 + 0.1 * on, e: 0.35 - 0.25 * on - 0.2 * up, grip: 0.1 + 0.8 * up, t: 0.1 })
    })
    glad(p, t > 1.4 && t < 3.4 ? 1 : 0)
  },
}
// ---------- the other village
/** Scratches the back of his head and looks at the sky. */
export const cecep: Style = {
  ...{ long: 3.6, swing: 1, reach: { stand: ['head', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const q = t % 6.6,
      up = soft(q, 3.2, 3.8) * (1 - soft(q, 5.5, 6.1)),
      rub = wave(q, 0.38) * up
    feet(p, 0.13, 0.045, 0.32)
    lean(p, 1, 0.9)
    p.hips.y = -0.02
    breathe(p, t, 3.4)
    calm(p, t, 5.9)
    p.head.p = 0.02 - 0.14 * up
    p.head.r += 0.16 * up
    Object.assign(p.arms[1], HIP)
    Object.assign(p.arms[0], { f: 0.05, o: 0.2, e: 0.3, t: 0.2, grip: 0.3 })
    Object.assign(p.arms[0], { k: up, x: 0.2, y: 0.17 + 0.02 * rub, z: -0.12, ex: 1, ey: 0.45, ez: 0.5 })
    p.arms[0].grip = 0.3 + 0.25 * up
    Object.assign(p.face, { browL: 0.5 * up, browR: 0.5 * up, y: 0.7 * up, lidL: 0.2, lidR: 0.2, smirk: 0.7 })
  },
  // jumps twice with both fists
  cheer(p, time) {
    const t = time % 3.6,
      a = jump(t, 0.4, 0.5, 0.26),
      b = jump(t, 1.3, 0.56, 0.34),
      up = Math.max(bump(t, 0.25, 1.05), bump(t, 1.12, 2.1)),
      shake = soft(t, 2.0, 2.3) * (1 - soft(t, 3.2, 3.6))
    feet(p, 0.14, 0.02, 0.28)
    fly(p, a, 0.08)
    fly(p, b, 0.16)
    p.hips.y -= 0.04 * shake
    p.chest.p -= 0.12 * up
    p.arms.forEach((m, i) => Object.assign(m, { o: 0.25 + 2.35 * up + 0.35 * shake, f: 0.1 + 0.5 * shake, e: 0.5 - 0.3 * up + (1.1 + 0.25 * wave(t, 0.3, i * 0.5)) * shake, grip: 0.95 }))
    glad(p, shake > 0.5 ? 1 : 0)
  },
}
/** Arms behind his back like a village elder, rocks from heel to toe. */
export const made: Style = {
  ...{ long: 4, swing: 0.9, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const rock = wave(t, 3.7)
    feet(p, 0.12, 0.0, 0.36)
    Object.assign(p.hips, { y: -0.012, z: 0.016 * rock, p: -0.05 + 0.02 * rock })
    p.spine.p = -0.05
    p.chest.p = -0.07
    p.head.p = 0.06
    p.feet.forEach((f) => (f.p = f.toes = 0.13 * Math.max(0, rock)))
    breathe(p, t, 3.6)
    calm(p, t, 7.1)
    p.arms.forEach((a, i) => Object.assign(a, { k: 1, x: 0.045, y: 0.06 + 0.03 * i, z: -0.2, ex: 1, ey: 0, ez: -0.5, hi: 0.2, ht: 0.4, grip: 0.5 }))
    Object.assign(p.face, { lidL: 0.34, lidR: 0.34, slantL: 0.15, slantR: 0.15, smirk: 0.6 })
  },
  // folds his hands, bows, and then throws both arms up
  cheer(p, time) {
    const t = time % 4,
      c = (l: Keys) => curve(t, l),
      fold = c([[0, 0], [0.45, 1], [1.7, 1], [2.05, 0]]),
      bow = c([[0.5, 0], [0.9, 1], [1.3, 1], [1.75, 0]]),
      j = jump(t, 2.05, 0.54, 0.28),
      up = c([[1.8, 0], [2.15, 1], [3.3, 1], [3.9, 0]])
    feet(p, 0.13, 0.01, 0.3)
    p.hips.p = 0.34 * bow
    p.hips.z = -0.06 * bow
    p.spine.p = 0.2 * bow
    p.head.p = 0.16 * bow - 0.1 * up
    fly(p, j, 0.1)
    p.arms.forEach((a, i) => {
      Object.assign(a, { o: 0.2 + 2.2 * up + 0.12 * wave(t, 0.6, i * 0.5) * up, f: 0.05, e: 0.35, grip: 0.12 + 0.2 * (1 - up) })
      Object.assign(a, { k: fold, x: 0.022, y: 0.36, z: 0.27, ex: 1, ey: -0.5, ez: -0.1 })
      a.hf = -0.9 * fold
      a.ht = 0.2 * fold
      a.grip *= 1 - fold
    })
    if (t > 1.7) glad(p)
    else Object.assign(p.face, { lidL: 0.2 + 0.6 * bow, lidR: 0.2 + 0.6 * bow })
  },
}
/** The one who thinks: a hand at his chin, points where the ball should go. */
export const rizal: Style = {
  ...{ long: 3.8, swing: 1, reach: { stand: ['hips', 'head'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const q = t % 7.8,
      point = soft(q, 4.6, 5) * (1 - soft(q, 6.4, 6.9)),
      tap = wave(t, 0.8)
    feet(p, 0.125, 0.06, 0.34)
    lean(p, -1, 0.8)
    p.hips.y = -0.018
    breathe(p, t, 3.1)
    p.head.p = 0.08
    p.head.r = 0.09
    p.head.w = 0.12 * wave(t, 5.3) + 0.45 * point
    // one arm lies across, the other stands on it
    Object.assign(p.arms[0], { k: 1, x: 0.02 + 0.27 * point, y: 0.25 + 0.21 * point, z: 0.2 + 0.24 * point, ex: 1, ey: -0.5, ez: 0.1, ht: 0.3, hi: 0.1, grip: 0.4 - 0.2 * point })
    Object.assign(p.arms[1], { k: 1, x: 0.045, y: -0.17, z: 0.215, ex: 0.55, ey: -1, ez: 0.2, hi: 0.3, ht: 0.5, grip: 0.6 + 0.05 * tap })
    Object.assign(p.face, { browL: 0.55, slantR: 0.35, lidR: 0.36, lidL: 0.22, x: 0.3 * wave(t, 5.3) + 0.5 * point, smirk: 0.6 })
  },
  // runs on the spot with fists at his sides, then both fingers to the sky
  cheer(p, time) {
    const t = time % 3.8,
      run = soft(t, 0.1, 0.4) * (1 - soft(t, 1.5, 1.8)),
      up = soft(t, 1.6, 2.0) * (1 - soft(t, 3.3, 3.8)),
      beat = wave(t, 0.36)
    feet(p, 0.11, 0, 0.22)
    p.hips.y = -0.04 * run + 0.015 * Math.abs(beat) * run
    p.hips.p = 0.12 * run - 0.06 * up
    p.chest.p = -0.16 * up
    p.head.p = -0.26 * up
    p.feet.forEach((f, i) => {
      const k = Math.max(0, (i ? 1 : -1) * beat) * run
      f.y = 0.16 * k
      f.p = 0.7 * k
    })
    p.arms.forEach((a, i) => Object.assign(a, { f: (i ? 1 : -1) * beat * 0.55 * run + 0.15 * up, o: 0.22 + 2.45 * up, e: 0.35 + 1.3 * run - 0.2 * up, grip: 0.85, t: 0.2 }))
    glad(p, up > 0.5 ? 1 : 0)
  },
}
/** Never tired: circles his arms and looks for the wind. */
export const baso: Style = {
  ...{ long: 3.4, swing: 1.15, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const q = t % 6.2,
      go = soft(q, 2.9, 3.3) * (1 - soft(q, 5, 5.5)),
      a = (q / 0.95) * TURN,
      shift = wave(t, 3.4)
    feet(p, 0.14, 0.05, 0.3)
    lean(p, shift, 0.8)
    p.hips.y = -0.026
    breathe(p, t, 2.5)
    calm(p, t, 4.3)
    p.arms.forEach((m, i) => {
      const r = a + i * Math.PI
      Object.assign(m, { f: 0.08 * wave(t, 2.9, i * 0.5), o: 0.22, e: 0.35, t: 0.15, grip: 0.3 })
      Object.assign(m, { k: go, x: 0.25, y: 0.42 + 0.13 * Math.sin(r), z: 0.16 + 0.14 * Math.cos(r), ex: 1, ey: -0.2, ez: -0.4 })
      m.grip = 0.3 + 0.5 * go
    })
    Object.assign(p.face, { lidL: 0.14, lidR: 0.14, browL: 0.3, browR: 0.3, smirk: 0.9 })
  },
  // rows a boat over the waves
  cheer(p, time) {
    const t = time % 3.4,
      on = soft(t, 0, 0.4) * (1 - soft(t, 3, 3.4)),
      a = (t / 0.85) * TURN,
      pull = Math.sin(a) * on
    feet(p, 0.17, 0.1, 0.3)
    Object.assign(p.hips, { y: -0.12 * on, z: -0.05 * pull, p: 0.16 * on + 0.12 * pull, w: 0.3 * on })
    p.spine.p = 0.12 * pull
    p.chest.p = 0.1 * pull
    p.chest.w = 0.16 * on
    p.head.p = -0.2 * pull - 0.08 * on
    p.arms.forEach((m, i) => Object.assign(m, { k: on, x: (i ? 0.02 : 0.2) , y: 0.27 + 0.07 * Math.cos(a) + (i ? 0.1 : 0), z: 0.32 + 0.12 * pull, ex: 1, ey: -0.3, ez: -0.3, grip: 0.95, o: 0.25, e: 0.6 }))
    glad(p, t > 0.8 && t < 2.8 ? 1 : 0)
  },
}
/** Both fists on his hips and his chest out. */
export const jali: Style = {
  ...{ long: 3.9, swing: 1.1, reach: { stand: ['hips', 'hips'], cheer: ['hips', 'hips'] } },
  stand(p, t) {
    const shift = soft(wave(t, 8.1), -0.3, 0.3) * 2 - 1,
      nod = bump(t % 5.2, 3.4, 3.8) + bump(t % 5.2, 3.8, 4.2)
    feet(p, 0.165, 0.03, 0.42)
    lean(p, shift, 0.75)
    p.hips.y = -0.02
    p.chest.p = -0.08
    breathe(p, t, 3.5)
    calm(p, t, 6.1)
    p.head.p = -0.03 + 0.13 * nod
    p.arms.forEach((a) => Object.assign(a, HIP))
    Object.assign(p.face, { slantL: 0.45, slantR: 0.45, lidL: 0.3, lidR: 0.3, smirk: 1 })
  },
  // heads a coconut that only he can see, and beats his chest
  cheer(p, time) {
    const t = time % 3.9,
      j = jump(t, 0.45, 0.6, 0.38),
      nod = bump(t, 0.62, 0.95),
      back = bump(t, 0.35, 0.72),
      beatOn = soft(t, 1.5, 1.8) * (1 - soft(t, 3.3, 3.8)),
      hit = Math.abs(wave(t, 0.62))
    feet(p, 0.16, 0.02, 0.36)
    fly(p, j, 0.16)
    p.spine.p += -0.2 * back + 0.22 * nod
    p.chest.p += -0.2 * back + 0.2 * nod - 0.1 * beatOn
    p.head.p += -0.25 * back + 0.45 * nod - 0.08 * beatOn
    p.hips.y -= 0.04 * beatOn
    p.arms.forEach((a, i) => {
      const k = i ? hit : 1 - hit
      Object.assign(a, { o: 0.3 + 0.6 * bump(t, 0.3, 1.1), f: 0.2 * back - 0.3 * nod, e: 0.6, grip: 0.9 })
      Object.assign(a, { k: beatOn, x: 0.06 + 0.12 * k, y: 0.33, z: 0.19 + 0.13 * k, ex: 1, ey: -0.4, ez: 0 })
      a.ht = 0.5 * beatOn
      a.hi = 0.3 * beatOn
    })
    glad(p, beatOn > 0.5 ? 1 : 0)
  },
}
