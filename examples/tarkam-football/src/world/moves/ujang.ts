/** Ujang by himself: he cannot stand still, thinks he is the best on the field, and shows it. */
import { bump, curve, type Keys, type Pose, soft } from '../body/pose'
import type { Style } from './style'

const TURN = Math.PI * 2
/** How long until he wipes his nose again. */
const WIPE = 6.2,
  CHEER = 5.4

/** One hip out, a fist on it, chin up, the other foot taps. Now and then he wipes his nose with his thumb. */
function stand(p: Pose, t: number) {
  const breath = Math.sin((t / 3.1) * TURN),
    shift = Math.sin((t / 7.3) * TURN) * 0.5 + 0.5,
    q = t % WIPE,
    wipe = soft(q, 3.3, 3.75) * (1 - soft(q, 4.55, 5)),
    rub = Math.sin(((q - 3.75) / 0.4) * TURN) * soft(q, 3.7, 3.85) * (1 - soft(q, 4.45, 4.6)),
    // three quick taps, then a rest
    beat = (t % 2.6) / 0.36,
    tap = beat < 3 ? Math.sin((beat % 1) * Math.PI) ** 2 : 0,
    [L, R] = p.feet,
    [aL, aR] = p.arms
  Object.assign(p.hips, { x: -0.048 - 0.008 * shift, y: -0.018 + 0.003 * breath, z: 0, p: -0.05, w: 0.1, r: 0.09 })
  Object.assign(p.spine, { p: -0.03, w: 0.02, r: -0.1 })
  Object.assign(p.chest, { p: -0.05 - 0.022 * breath, w: 0.05, r: -0.07 })
  Object.assign(p.head, {
    p: -0.1 - 0.12 * wipe + 0.02 * Math.sin((t / 2.2) * TURN),
    w: -0.14 + 0.16 * Math.sin((t / 5.3) * TURN) * (1 - wipe) - 0.1 * wipe,
    r: 0.12 + 0.04 * Math.sin((t / 4.1) * TURN),
  })
  Object.assign(R, { x: 0.075, z: 0.075, y: 0, p: 0, out: 0.32, toes: 0, knee: 0.2 })
  Object.assign(L, { x: 0.15, z: 0.23, y: 0, p: 0.06 + 0.3 * tap, out: 0.42, toes: 0.06 + 0.3 * tap, knee: 0.35 })
  // the fist rests on the hip bone
  Object.assign(aR, { ...{ k: 1, x: 0.224, y: 0.085, z: 0.02, ex: 1, ey: 0.1, ez: -0.75 }, ...{ hi: -0.75, ht: 0.3, hf: 0.3, grip: 0.85 } })
  // hangs loosely, or goes up to the nose
  const loose = 1 - wipe
  Object.assign(aL, { f: 0.06 + 0.05 * Math.sin((t / 3.7) * TURN), o: 0.2 + 0.015 * breath, t: 0.25, e: 0.32 })
  Object.assign(aL, { ...{ k: wipe, x: 0.09 + 0.02 * rub, y: -0.045, z: 0.225 }, ...{ ex: 0.9, ey: -0.5, ez: 0.1 } })
  Object.assign(aL, { grip: 0.35 + 0.6 * wipe, thumb: wipe, hi: 0.1 * loose + 0.25 * wipe, ht: 0.9 * wipe, hf: 0 })
  const f = p.face
  f.browL = 0.75 + 0.2 * wipe
  f.browR = -0.05
  f.slantR = 0.35
  f.slantL = -0.1
  f.lidL = 0.3 + 0.15 * wipe
  f.lidR = 0.42 + 0.1 * wipe
  f.x = 0.35 * Math.sin((t / 5.3) * TURN + 0.5)
  p.hair = 0.05 * breath
}
/** Jumps with a fist in the air, dances with both thumbs up as at a village wedding, and strokes his hair. */
function cheer(p: Pose, time: number) {
  const t = time % CHEER,
    c = (l: Keys) => curve(t, l),
    [L, R] = p.feet,
    [aL, aR] = p.arms,
    // in the air
    fly = t > 0.34 && t < 0.86 ? 4 * ((t - 0.34) / 0.52) * (1 - (t - 0.34) / 0.52) : 0,
    tuck = bump(t, 0.36, 0.84),
    // the dance: to one side and the other, both knees soft
    dance = soft(t, 1.1, 1.45) * (1 - soft(t, 3.5, 3.8)),
    beat = ((t - 1.1) / 0.52) * Math.PI,
    side = Math.sin(beat) * dance,
    late = Math.sin(beat - 0.5) * dance,
    dip = Math.cos(beat * 2) * dance,
    comb = soft(t, 3.65, 4.0) * (1 - soft(t, 4.75, 5.35)),
    stroke = soft(t, 4.0, 4.7)
  Object.assign(p.hips, {
    x: side * 0.1,
    y: c([[0, -0.03], [0.2, -0.15], [0.34, 0], [0.84, -0.02], [0.98, -0.15], [1.2, -0.04], [3.6, -0.04], [4, -0.025], [CHEER, -0.03]]) + fly * 0.34 - dance * 0.075 - dip * 0.022,
    ...{ z: 0, p: c([[0, 0], [0.2, 0.25], [0.4, -0.1], [0.98, 0.18], [1.25, 0]]), w: late * 0.26, r: -side * 0.24 },
  })
  Object.assign(p.spine, { p: c([[0, 0], [0.2, 0.22], [0.45, -0.14], [0.98, 0.16], [1.25, 0]]) - dance * 0.05, w: 0, r: side * 0.22 })
  Object.assign(p.chest, { p: c([[0, -0.02], [0.2, 0.2], [0.45, -0.18], [0.98, 0.1], [1.25, -0.03], [3.7, -0.04], [4.3, -0.16], [CHEER, -0.02]]), w: -late * 0.24, r: late * 0.2 })
  Object.assign(p.head, {
    p: c([[0, 0], [0.2, -0.3], [0.45, 0], [0.98, -0.24], [1.25, -0.06], [3.7, -0.05], [4.3, -0.14], [CHEER, 0]]),
    w: -late * 0.12 + 0.22 * comb,
    r: -late * 0.24 - 0.1 * comb,
  })
  for (const [i, f] of p.feet.entries()) {
    const s = i ? -1 : 1,
      // the heel of the side he leaves comes up
      heel = Math.max(0, -s * side) * 0.45
    f.x = 0.135
    f.z = i ? 0.09 : 0.11
    f.y = fly * 0.34 + tuck * (i ? 0.16 : 0.05)
    f.p = heel + tuck * (i ? 0.95 : 0.6) + bump(t, 0.24, 0.44) * 0.4
    f.toes = heel + bump(t, 0.24, 0.4) * 0.4 * (fly ? 0 : 1)
    f.out = 0.3
    f.knee = 0.35
    f.z -= tuck * (i ? 0.16 : 0.02)
  }
  void [L, R]
  // the right fist up, the left one down
  const punch = c([[0.16, 0], [0.42, 1], [0.8, 1], [1.05, 0]])
  // it goes up at his side, so it never crosses his face
  aR.f = c([[0, 0.05], [0.2, -0.6], [0.36, 0.1], [0.85, 0.15], [1.35, 0.4]])
  aR.o = c([[0, 0.2], [0.2, 0.45], [0.44, 2.72], [0.76, 2.78], [1.1, 0.5], [1.35, 0.3]])
  aR.e = c([[0, 0.4], [0.2, 1.3], [0.42, 0.14], [0.78, 0.16], [1.05, 0.9], [1.35, 1.2]])
  aL.f = c([[0, 0.05], [0.2, -0.6], [0.42, 0.35], [0.8, 0.3], [1.1, 0.45], [1.35, 0.4]])
  aL.o = c([[0, 0.2], [0.42, 0.45], [1.1, 0.3]])
  aL.e = c([[0, 0.4], [0.2, 1.2], [0.45, 1.8], [0.8, 1.7], [1.1, 1.2], [1.35, 1.2]])
  for (const [i, a] of p.arms.entries()) {
    const s = i ? -1 : 1,
      swing = Math.sin(beat - 0.75 + (i ? 0 : Math.PI)) * dance
    a.f += swing * 0.38
    a.e += -swing * 0.15 - (1 - dance) * soft(t, 3.4, 3.8) * 0.85
    a.f -= (1 - dance) * soft(t, 3.4, 3.8) * 0.35
    a.o += dance * 0.22 - side * s * 0.05
    a.t = dance * 0.12
    a.grip = Math.max(0.95 * punch, 0.95 * dance, 0.35)
    a.thumb = dance
    a.ht = -0.1 * dance
  }
  // a hand goes over the tuft from front to back
  Object.assign(aR, { k: comb, x: 0.125, y: 0.35 + 0.03 * Math.sin(stroke * Math.PI), z: 0.17 - 0.22 * stroke, ex: 1, ey: -0.2, ez: 0.45 })
  aR.grip = Math.max(aR.grip * (1 - comb), 0.2 * comb)
  aR.hi = 0.35 * comb
  aR.ht = 0
  Object.assign(aL, { ...{ x: 0.224, y: 0.085, z: 0.02, ex: 1, ey: 0.1, ez: -0.75 }, k: comb })
  aL.grip = Math.max(aL.grip, 0.85 * comb)
  aL.hi = -0.75 * comb
  aL.ht = 0.3 * comb
  aL.hf = 0.3 * comb
  const f = p.face,
    glad = t > 0.3 && t < 3.72 ? 1 : 0
  f.grin = glad
  f.smirk = 1 - glad
  f.arcs = t > 1.0 && t < 3.6 ? 1 : 0
  f.browL = glad * 0.6 + comb * 0.8
  f.browR = glad * 0.6
  f.slantR = 0.3 * comb
  f.lidL = 0.2 + 0.2 * comb
  f.lidR = 0.2 + 0.3 * comb
  p.hair = -0.75 * bump(t, 4.15, 4.95)
}
export const ujang: Style = { stand, cheer, reach: { stand: ['head', 'hips'], cheer: ['hips', 'head'] }, long: CHEER, swing: 1.05 }
