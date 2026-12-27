/** The bones inside a player, and where they are for somebody of his size. All of them are straight when he stands with his arms down, so every
    turn begins at nothing. Left is +x, because he looks along +z. */
import * as THREE from 'three'
import type { Look } from '../looks'

export type V3 = readonly [number, number, number]

/** Name and whose child it is. A parent stands before its children. */
const TREE = [
  ['hips', ''],
  ['spine', 'hips'],
  ['chest', 'spine'],
  ['neck', 'chest'],
  ['head', 'neck'],
  // the shirt below the belt is pushed by the thighs, one bone for each quarter
  ...(['hemFL', 'hemFR', 'hemBL', 'hemBR'] as const).map((n) => [n, 'hips'] as const),
  ...(['L', 'R'] as const).flatMap(
    (s) =>
      [
        [`arm${s}`, 'chest'],
        [`fore${s}`, `arm${s}`],
        [`hand${s}`, `fore${s}`],
        [`fist${s}`, `hand${s}`],
        [`tips${s}`, `fist${s}`],
        [`thumb${s}`, `hand${s}`],
        [`thigh${s}`, 'hips'],
        [`shin${s}`, `thigh${s}`],
        [`foot${s}`, `shin${s}`],
        [`toes${s}`, `foot${s}`],
      ] as const,
  ),
  ...(['hair', 'browL', 'browR', 'gazeL', 'gazeR', 'lidL', 'lidR', 'underL', 'underR', 'jaw', 'lip', 'cornerL', 'cornerR'] as const).map((n) => [n, 'head'] as const),
  ['tuft', 'hair'],
] as const
export type Bone = (typeof TREE)[number][0]
export const BONES = TREE.map(([n]) => n) as readonly Bone[]
export const nr = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<Bone, number>

export type Joints = Record<Bone, V3>
export type Sizes = {
  at: Joints
  /** Everything grows with this. */ s: number
  /** Chin, top of the skull, and between them. */ chin: number
  head: number
  arm: number
  fore: number
  thigh: number
  shin: number
  /** From the ankle down to the sole, and forward to the ball of the foot. */ ankle: number
  ball: number
  /** His body as rings that no hand may go through: height above the hips, half its width and depth, and how far it lies in front. */ rings: readonly (readonly [number, number, number, number])[]
}
/** Where things are on a head, in shares of its height: from the middle of the chin outwards, up, and forward. */
export const EYE = { x: 0.166, y: 0.425, z: 0.252, r: 0.132 }
export const MOUTH = { y: 0.19, z: 0.36, wide: 0.112 }
/** The body is made with arms and legs spread, so that nothing grows together. By this much each of them comes back down. */
export const SPREAD = { arm: 0.72, leg: 0.13 }
/** Where everything is. Four heads make a child, and nearly five somebody who is grown. */
export function measure(l: Pick<Look, 'tall' | 'wide' | 'head' | 'hand' | 'foot' | 'kid' | 'belly'>): Sizes {
  const s = l.tall / 1.66,
    of = (kid: number, grown: number) => (l.kid ? kid : grown),
    head = (l.tall / of(4.05, 4.9)) * l.head,
    chin = l.tall - head,
    hip = l.tall * of(0.425, 0.47),
    knee = l.tall * of(0.232, 0.255),
    ankle = 0.08 * s * l.foot,
    ball = 0.105 * s * l.foot,
    shoulder = [of(0.158, 0.166) * s * l.wide, chin - l.tall * of(0.082, 0.084)] as const,
    arm = of(0.224, 0.24) * s,
    fore = of(0.2, 0.21) * s,
    hipX = of(0.08, 0.084) * s * (0.4 + 0.6 * l.wide),
    y = (k: number) => chin + head * k,
    at = {
      hips: [0, hip, 0],
      spine: [0, hip + 0.1 * s, 0],
      chest: [0, hip + 0.24 * s, 0],
      neck: [0, chin - 0.055 * s, -0.018 * s],
      head: [0, chin + 0.03 * s, -0.012 * s],
      hair: [0, y(0.85), head * 0.1],
      tuft: [0, y(0.98), head * 0.2],
      jaw: [0, y(0.33), -0.03 * head],
      lip: [0, y(MOUTH.y + 0.03), MOUTH.z * head],
    } as Record<string, V3>
  for (const [n, k] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const [x, h] = shoulder,
      eye: V3 = [k * head * EYE.x, y(EYE.y), head * EYE.z]
    Object.assign(at, {
      [`arm${n}`]: [k * x, h, 0],
      [`fore${n}`]: [k * x, h - arm, 0],
      [`hand${n}`]: [k * x, h - arm - fore, 0],
      [`fist${n}`]: [k * x, h - arm - fore - 0.082 * s * l.hand, 0],
      [`tips${n}`]: [k * x, h - arm - fore - 0.116 * s * l.hand, 0],
      [`thumb${n}`]: [k * x, h - arm - fore - 0.024 * s * l.hand, 0.026 * s * l.hand],
      [`thigh${n}`]: [k * hipX, hip, 0],
      [`shin${n}`]: [k * hipX, knee, 0],
      [`foot${n}`]: [k * hipX, ankle, 0],
      [`toes${n}`]: [k * hipX, 0.016 * s * l.foot, ball],
      [`brow${n}`]: [k * head * EYE.x, y(0.64), head * 0.33],
      [`corner${n}`]: [k * head * MOUTH.wide, y(MOUTH.y), head * 0.3],
      ...Object.fromEntries([`lid${n}`, `gaze${n}`, `under${n}`].map((b) => [b, eye])),
      // they turn around the same place as the thigh under them, so the cloth keeps its distance
      [`hemF${n}`]: [k * hipX, hip, 0],
      [`hemB${n}`]: [k * hipX, hip, 0],
    })
  }
  return {
    at: at as Joints,
    ...{ s, chin, head, arm, fore, ankle, ball, thigh: hip - knee, shin: knee - ankle },
    rings: (
      [
        [-0.06, 0.176, 0.142, 0.004, 1],
        [0.03, 0.17, 0.136, 0.004, 2],
        [0.14, 0.154, 0.118, 0.004, 2.2],
        [0.23, 0.165, 0.122, 0.004, 0.9],
        [0.33, 0.17, 0.122, 0.002, 0],
        [0.42, 0.12, 0.09, -0.008, 0],
      ] as const
    ).map(([y0, x, d, front, b]) => [y0 * s, (x * l.wide + 0.016 * b * l.belly) * s, (d * (0.6 + 0.4 * l.wide) + 0.028 * b * l.belly) * s, (front + 0.02 * b * l.belly) * s] as const),
  }
}
/** New bones for one player. The shape is shared, his bones are his own. */
export function bones(z: Sizes) {
  const all = {} as Record<Bone, THREE.Bone>
  for (const [n, up] of TREE) {
    const b = (all[n] = new THREE.Bone()),
      p = z.at[n],
      q = up ? z.at[up as Bone] : ([0, 0, 0] as const)
    b.name = n
    b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2])
    if (up) all[up as Bone].add(b)
  }
  return all
}
const ARM = /^(arm|fore|hand|fist|tips|thumb)[LR]$/,
  LEG = /^(thigh|shin|foot|toes)[LR]$/
/** The other way round of where they stand in the shape as it was made, for the skeleton: arms and legs are spread there. */
export const inverses = (z: Sizes) =>
  BONES.map((n) => {
    const m = new THREE.Matrix4().makeTranslation(-z.at[n][0], -z.at[n][1], -z.at[n][2]),
      side = n.endsWith('L') ? 1 : -1,
      [by, root] = ARM.test(n) ? [SPREAD.arm, z.at[side > 0 ? 'armL' : 'armR']] : LEG.test(n) ? [SPREAD.leg, z.at[side > 0 ? 'thighL' : 'thighR']] : [0, null]
    if (!root) return m
    return m
      .multiply(new THREE.Matrix4().makeTranslation(...root))
      .multiply(new THREE.Matrix4().makeRotationZ(-side * by))
      .multiply(new THREE.Matrix4().makeTranslation(-root[0], -root[1], -root[2]))
  })
