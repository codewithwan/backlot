/** The neighbours: who they are, how they sit or stand, and what they do while they look on. Known to sculpt/, which makes them, and to the field,
    where they move. What they do is worked out once for each of them, because there are many and nobody looks at one for long. */
import * as THREE from 'three'
import { type Bone, bones, BONES, measure, type Sizes } from './body/bones'
import { bump, clear, lerp, type Pose, soft, still } from './body/pose'
import { Rig } from './body/rig'
import { anybody, type Look } from './looks'

export type Someone = {
  seed: number
  look: Partial<Omit<Look, 'face'>> & { face?: Partial<Look['face']> }
  shirt: string
  second?: string
  pants?: string
  plain?: 'plain' | 'stripes' | 'check'
  /** Long sleeves. */ long?: boolean
  /** A veil over head and shoulders, and a long dress: their colours. */ veil?: string
  gown?: string
  /** Sits or squats: he does not jump. */ sits?: boolean
  pose: (p: Pose) => void
}
const stand = (p: Pose, wide = 0.1) => p.feet.forEach((f, i) => Object.assign(f, { x: wide, z: 0.09 + (i ? -0.02 : 0.02), out: 0.3 }))
const laugh = (p: Pose) => Object.assign(p.face, { grin: 1, smirk: 0, arcs: 0.6, browL: 0.5, browR: 0.5 })
/** On a bench, `y` lower than he stands. */
function sit(p: Pose, y: number, far = 0.46) {
  Object.assign(p.hips, { y, z: -0.02, p: -0.06 })
  p.spine.p = 0.12
  p.chest.p = 0.12
  p.head.p = -0.1
  p.feet.forEach((f, i) => Object.assign(f, { x: 0.13, z: far + (i ? 0.05 : -0.02), out: 0.25, knee: 0.35 }))
  // hands lie on the knees
  p.arms.forEach((a) => Object.assign(a, { k: 1, x: 0.15, y: 0.13, z: 0.34, ex: 1, ey: -0.2, ez: -0.6, grip: 0.4, hf: 0.3 }))
}
function squat(p: Pose, y: number) {
  Object.assign(p.hips, { y, z: -0.08, p: 0.35 })
  p.spine.p = 0.35
  p.chest.p = 0.2
  p.head.p = -0.55
  p.feet.forEach((f) => Object.assign(f, { x: 0.17, z: 0.14, out: 0.45, knee: 0.9 }))
  p.arms.forEach((a) => Object.assign(a, { k: 1, x: 0.1, y: 0.16, z: 0.44, ex: 1, ey: -0.3, ez: -0.3, grip: 0.4 }))
}
const child = { kid: true, tall: 1.12, head: 1.04, limb: 0.92, wide: 1, belly: 0.1, hand: 1.05, foot: 1.05, beard: 'none', moustache: 0, extras: [] } as const,
  young = { age: 0, jaw: 0.95, cheek: 1.3, chin: 0.9, nose: 0.9, long: 1, brow: 0.75, eye: 1.04 }
export const WHO: Record<string, Someone> = {
  'neighbour-father': {
    ...{ seed: 3, shirt: '#f2ead8', second: '#7fa0b4', plain: 'stripes', pants: '#4a3f38' },
    sits: true,
    look: { tall: 1.66, hair: 'peci', moustache: 0.9, beard: 'none', belly: 0.5, feet: 'bare', long: false, skin: '#9a5f38', extras: ['sarong'], face: { age: 0.9, cheek: 1.2 } },
    pose: (p) => {
      sit(p, -0.27)
      laugh(p)
    },
  },
  'neighbour-mother': {
    ...{ seed: 5, shirt: '#d8637a', veil: '#f0c46a', gown: '#d8637a', long: true },
    look: { tall: 1.57, hair: 'bald', beard: 'none', moustache: 0, feet: 'bare', belly: 0.25, limb: 0.9, skin: '#b87a4c', extras: [], face: { age: 0.3, brow: 0.7, eye: 1.03, lips: 1.2, jaw: 0.92, nose: 0.85, cheek: 1.25 } },
    pose(p) {
      stand(p, 0.07)
      laugh(p)
      p.head.r = 0.1
      // claps
      p.arms.forEach((a, i) => Object.assign(a, { k: 1, x: 0.035, y: 0.34 + 0.02 * i, z: 0.27, ex: 1, ey: -0.6, ez: -0.1, grip: 0.1, hf: -0.7 }))
    },
  },
  'neighbour-aunt': {
    ...{ seed: 8, shirt: '#4f8f9a', veil: '#7d4f86', gown: '#3f6f8a', long: true },
    look: { tall: 1.53, hair: 'bald', beard: 'none', moustache: 0, feet: 'bare', wide: 1.12, belly: 0.6, limb: 1, skin: '#9d633c', extras: [], face: { age: 0.6, brow: 0.75, lips: 1.15, jaw: 1.05, cheek: 1.3, nose: 1 } },
    pose(p) {
      stand(p, 0.08)
      p.hips.r = 0.05
      p.head.w = 0.35
      // one hand on her hip, the other shouts
      Object.assign(p.arms[0], { k: 1, x: 0.235, y: 0.09, z: 0.02, ex: 1, ey: 0.1, ez: -0.7, grip: 0.7, hi: -0.7 })
      Object.assign(p.arms[1], { o: 0.5, f: 1.9, e: 1.1, grip: 0.1 })
      laugh(p)
      p.face.arcs = 0
    },
  },
  'neighbour-child': {
    ...{ seed: 2, shirt: '#f2c230', pants: '#c22f28' },
    look: { ...child, hair: 'fringe', feet: 'bare', loose: 0.9, long: false, skin: '#a96c41', face: young },
    pose(p) {
      stand(p, 0.13)
      p.arms.forEach((a, i) => Object.assign(a, { o: 2.35 + 0.2 * i, e: 0.45, grip: 0.9 }))
      p.head.p = -0.12
      laugh(p)
    },
  },
  'neighbour-squatting': {
    ...{ seed: 6, shirt: '#3a7fc0', second: '#f2ead8', plain: 'stripes', pants: '#5a4a3a' },
    sits: true,
    look: { ...child, tall: 1.2, hair: 'crew', feet: 'bare', loose: 0.6, long: false, skin: '#7a4527', face: young },
    pose(p) {
      squat(p, -0.42)
      laugh(p)
    },
  },
  'neighbour-youth': {
    ...{ seed: 11, shirt: '#e8e2d2', second: '#3f8f4a', plain: 'check', pants: '#3a4a66' },
    look: { tall: 1.74, hair: 'shaggy', beard: 'none', moustache: 0, feet: 'boots', boots: '#d9512c', sock: 0.3, long: true, loose: 0.7, skin: '#c08655', belly: 0, extras: ['bracelet'], face: { age: 0.1 } },
    pose(p) {
      stand(p, 0.15)
      Object.assign(p.hips, { x: 0.04, r: -0.07 })
      p.spine.r = 0.07
      // folded arms
      Object.assign(p.arms[0], { k: 1, x: -0.06, y: 0.25, z: 0.2, ex: 1, ey: -0.4, ez: 0.1, grip: 0.6 })
      Object.assign(p.arms[1], { k: 1, x: -0.06, y: 0.29, z: 0.23, ex: 1, ey: -0.4, ez: 0.1, grip: 0.6 })
      p.face.smirk = 1
    },
  },
  'neighbour-joko': {
    ...{ seed: 14, shirt: '#c9764f', pants: '#2b2e38' },
    look: { tall: 1.7, hair: 'cap', beard: 'none', moustache: 0.7, feet: 'boots', boots: '#23262b', sock: 0.3, long: true, belly: 0.35, skin: '#ab6e42', extras: ['towel'], face: { age: 0.5 } },
    pose(p) {
      stand(p, 0.12)
      laugh(p)
      Object.assign(p.arms[0], { o: 1.9, f: 0.3, e: 0.9, grip: 0.1 })
      Object.assign(p.arms[1], { k: 1, x: 0.18, y: 0.14, z: 0.26, ex: 1, ey: -0.2, ez: -0.5, grip: 0.7 })
    },
  },
  'neighbour-uncle': {
    ...{ seed: 17, shirt: '#6f8f4a', second: '#e8d9a8', plain: 'check', pants: '#6a5442' },
    sits: true,
    look: { tall: 1.7, hair: 'parted', hairColour: '#8d8a86', beard: 'none', moustache: 0.6, feet: 'bare', long: true, belly: 0.2, wide: 0.96, skin: '#875030', extras: [], face: { age: 1 } },
    pose(p) {
      sit(p, -0.28, 0.5)
      // points at the one who should have shot
      Object.assign(p.arms[1], { k: 1, x: 0.24, y: 0.45, z: 0.5, ex: 1, ey: -0.5, ez: 0, grip: 0.35 })
      p.head.w = -0.2
      Object.assign(p.face, { grin: 0.8, smirk: 0, slantL: 0.6, slantR: 0.6 })
    },
  },
}
export function lookOfNeighbour(id: string): Look {
  const w = WHO[id],
    from = anybody(w.seed)
  return { ...from, long: false, ...w.look, face: { ...from.face, ...w.look.face } }
}
export function homeOf(id: string) {
  const p = clear(still())
  WHO[id].pose(p)
  return p
}
/** The bones that move on somebody who only looks on. */
export const FEW = ['hips', 'spine', 'chest', 'neck', 'head', 'hemFL', 'hemFR', 'hemBL', 'hemBR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const satisfies readonly Bone[]
const parent = new Map<string, string>()
{
  const all = bones(measure(anybody(1)))
  for (const n of BONES) parent.set(n, all[n].parent?.name ?? '')
}
/** For every bone of a player the one of these it goes with. */
export const few = BONES.map((n) => {
  let at: string = n
  while (!(FEW as readonly string[]).includes(at)) at = parent.get(at)!
  return (FEW as readonly string[]).indexOf(at)
})

/** What they do. `calm` = they look on, `clap`, `cheer` = both arms up, and whoever stands jumps, `oh` = hands to the head, so near! */
export const DOES = ['calm', 'clap', 'cheer', 'oh'] as const
export type Does = (typeof DOES)[number]
/** How many pictures of each, and how long all of them take. */
export const LONG: Record<Does, readonly [many: number, secs: number]> = { calm: [28, 5.6], clap: [12, 0.46], cheer: [18, 0.78], oh: [16, 2.4] }
const TURN = Math.PI * 2
/** `k` = 0 to 1, how far it is. Every one of them ends as it begins. */
function does(p: Pose, what: Does, k: number, z: Sizes, { sits = false, gown }: Someone) {
  const a = k * TURN,
    [L, R] = p.arms,
    both = (f: (m: (typeof p.arms)[number], side: 1 | -1) => void) => (f(L, 1), f(R, -1))
  if (what === 'calm') {
    // the weight goes from one leg to the other, and the head goes with whatever is talked about
    const s = Math.sin(a)
    if (!sits) p.hips.x += 0.035 * s
    if (!sits) p.hips.r -= 0.05 * s
    p.spine.r += 0.06 * s
    p.chest.w += 0.1 * Math.sin(a + 0.6)
    p.chest.p += 0.03 * Math.sin(a * 3)
    p.head.w += 0.22 * Math.sin(a + 1.2) + 0.08 * Math.sin(a * 2)
    p.head.r += 0.07 * Math.sin(a * 2 + 0.5)
    p.head.p += 0.05 * Math.sin(a * 3 + 1)
    both((m, side) => {
      if (m.k) m.y += 0.008 * Math.sin(a * 3)
      else {
        m.f += 0.14 * Math.sin(a + side)
        m.o += 0.07 * Math.sin(a * 2 + side)
        m.e += 0.12 * Math.sin(a * 2 + side * 0.6)
      }
    })
    return
  }
  // both hands are free for it
  if (what === 'clap') {
    const open = (0.5 + 0.5 * Math.cos(a)) ** 0.8
    p.chest.p += 0.03 * Math.cos(a)
    p.head.p -= 0.08 - 0.04 * Math.cos(a)
    p.head.r += 0.05 * Math.sin(a)
    if (!sits) p.hips.y -= 0.018 * (1 - open)
    both((m, side) => Object.assign(m, { k: 1, x: 0.028 + 0.13 * open, y: 0.42 + 0.02 * side, z: 0.3, ex: 1, ey: -0.5, ez: -0.1, grip: 0.05, hf: -0.6, hi: 0.25 }))
    return
  }
  if (what === 'cheer') {
    // down on the knees, off, and down again; whoever sits throws his arms up and bounces
    const fly = Math.max(0, Math.sin(a - 0.9)),
      down = bump((k + 0.5) % 1, 0.28, 0.82) * 0.8
    p.hips.y += sits ? 0.03 * fly : (gown ? 0.1 : 0.2) * fly - 0.09 * down
    if (!sits)
      for (const f of p.feet) {
        f.y += (gown ? 0.1 : 0.2) * fly
        f.p = lerp(f.p, 0.7, soft(fly, 0, 0.5))
      }
    p.spine.p += 0.1 * down - 0.05 * fly
    p.chest.p -= 0.1 * fly - 0.06 * down
    p.head.p -= 0.16
    p.head.r += 0.06 * Math.sin(a)
    both((m, side) => Object.assign(m, { k: 0, f: 2.35 + 0.45 * fly - 0.35 * down, o: 0.42 + 0.12 * Math.sin(a + side), t: 0, e: 0.75 - 0.55 * fly + 0.25 * down, hf: 0, hi: 0, grip: side > 0 ? 0.85 : 0.1 }))
    return
  }
  const no = Math.sin(a)
  p.spine.p += sits ? 0.06 : -0.06
  p.chest.p -= 0.08
  p.head.p += 0.02 + 0.06 * Math.cos(a)
  p.head.w += 0.22 * no
  // beside the head, as seen from the hips
  const y = (z.chin + 0.62 * z.head - z.at.hips[1]) / z.s - (sits ? 0.03 : 0)
  both((m) => Object.assign(m, { k: 1, x: 0.21, y, z: sits ? 0.12 : 0.05, ex: 1, ey: 0.1, ez: 0.3, grip: 0.15, hf: 0, hi: 0.5 }))
}
/** Every picture of everything somebody does: three rows of numbers for each of his bones, from how he was made to how he is then. */
export type Clip = { many: number; secs: number; rows: Float32Array; /** Where his neck is in each picture: his head turns around it. */ necks: Float32Array }
const known = new Map<string, Record<Does, Clip>>()
export function clips(id: string) {
  const had = known.get(id)
  if (had) return had
  const z = measure(lookOfNeighbour(id)),
    own = bones(z),
    rig = new Rig(own, z),
    into = (p: Pose) => {
      rig.apply(p, ['hips', 'hips'])
      rig.cloth(0, 0)
      own.hips.updateMatrixWorld(true)
    }
  into(homeOf(id))
  const home = FEW.map((n) => own[n].matrixWorld.clone().invert()),
    m = new THREE.Matrix4(),
    all = {} as Record<Does, Clip>
  for (const what of DOES) {
    const [many, secs] = LONG[what],
      rows = new Float32Array(many * FEW.length * 12),
      necks = new Float32Array(many * 3)
    for (let i = 0; i < many; i++) {
      const p = homeOf(id)
      does(p, what, i / many, z, WHO[id])
      into(p)
      FEW.forEach((n, j) => {
        const e = m.multiplyMatrices(own[n].matrixWorld, home[j]).elements,
          at = (i * FEW.length + j) * 12
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) rows[at + r * 4 + c] = e[r + c * 4]
      })
      necks.set(new THREE.Vector3().setFromMatrixPosition(own.neck.matrixWorld).toArray(), i * 3)
    }
    all[what] = { many, secs, rows, necks }
  }
  known.set(id, all)
  return all
}
