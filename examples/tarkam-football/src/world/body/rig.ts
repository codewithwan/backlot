/** Turns a pose into bones. Feet and, if a move wants it, hands are given as places: how the knee and the elbow bend for that is worked out here. */
import * as THREE from 'three'
import type { Bone, Sizes } from './bones'
import type { Pose } from './pose'

/** From where a hand is told its place: beside the hips, or from the middle of the head. */
export type Reach = 'hips' | 'head'
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  hinge = new THREE.Vector3(),
  way = new THREE.Vector3(),
  aside = new THREE.Vector3(),
  third = new THREE.Vector3(),
  goal = new THREE.Vector3(),
  pole = new THREE.Vector3(),
  shift = new THREE.Vector3(),
  m = new THREE.Matrix4(),
  e = new THREE.Euler(),
  q = new THREE.Quaternion(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  foot = new THREE.Quaternion(),
  chest = new THREE.Quaternion(),
  head = new THREE.Quaternion(),
  body = new THREE.Quaternion(),
  unhead = new THREE.Quaternion(),
  unbody = new THREE.Quaternion(),
  spot = new THREE.Vector3(),
  out = new THREE.Vector3(),
  seen = new THREE.Vector3(),
  below = new THREE.Vector3(),
  skull = new THREE.Vector3(),
  trunk = new THREE.Vector3(),
  thighs = [new THREE.Vector3(), new THREE.Vector3()],
  axis = new THREE.Vector3(),
  joint = new THREE.Vector3()

/** Two bones that hang straight down and have to end at `to`. Writes how the upper one turns, and gives back how far the joint is bent.
    `to` and `pole`, where the joint should point, are seen from the parent. */
function bend(upper: THREE.Quaternion, to: THREE.Vector3, a: number, b: number, side: 1 | -1) {
  const far = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.9995, to.length())),
    open = Math.acos(Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far)))),
    inner = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - far * far) / (2 * a * b))))
  way.copy(to).normalize()
  aside.copy(pole).addScaledVector(way, -pole.dot(way)).normalize()
  way.multiplyScalar(Math.cos(open)).addScaledVector(aside, Math.sin(open))
  // the axis the joint turns around, the same for a knee in front and an elbow behind
  hinge.crossVectors(aside, way).multiplyScalar(side).normalize()
  way.negate()
  upper.setFromRotationMatrix(m.makeBasis(hinge, way, third.crossVectors(hinge, way)))
  return Math.PI - inner
}
export class Rig {
  constructor(
    readonly bones: Record<Bone, THREE.Bone>,
    readonly z: Sizes,
  ) {}
  /** How far hips move for one unit of a pose. */
  private get s() {
    return this.z.s
  }
  apply(p: Pose, reach: readonly [Reach, Reach]) {
    const { bones: b, z } = this,
      { s } = z,
      h = p.hips
    b.hips.position.set(h.x * s, z.at.hips[1] + h.y * s, h.z * s)
    b.hips.quaternion.setFromEuler(e.set(h.p, h.w, h.r, 'YXZ'))
    b.spine.quaternion.setFromEuler(e.set(p.spine.p, p.spine.w, p.spine.r, 'YXZ'))
    b.chest.quaternion.setFromEuler(e.set(p.chest.p, p.chest.w, p.chest.r, 'YXZ'))
    // the neck takes a third of what the head does
    b.neck.quaternion.setFromEuler(e.set(p.head.p * 0.35, p.head.w * 0.35, p.head.r * 0.4, 'YXZ'))
    b.head.quaternion.setFromEuler(e.set(p.head.p * 0.65, p.head.w * 0.65, p.head.r * 0.6, 'YXZ'))
    this.leg(p, 0)
    this.leg(p, 1)
    this.arm(p, 0, reach[0])
    this.arm(p, 1, reach[1])
    this.face(p)
  }
  private leg(p: Pose, i: 0 | 1) {
    const { bones: b, z } = this,
      n = i ? 'R' : 'L',
      side = i ? -1 : 1,
      f = p.feet[i],
      { s } = z
    foot.setFromAxisAngle(Y, side * f.out).multiply(q.setFromAxisAngle(X, f.p))
    if (f.r) foot.premultiply(q.setFromAxisAngle(Z, f.r))
    // from the ball of the foot back to the ankle
    goal.set(0, z.ankle, -z.ball).applyQuaternion(foot)
    goal.x += side * f.x * s
    goal.y += f.y * s
    goal.z += f.z * s
    // as the hips see it, from the upper end of the leg
    q1.copy(b.hips.quaternion).invert()
    goal.sub(b.hips.position).applyQuaternion(q1).sub(b[`thigh${n}`].position)
    pole.set(side * f.knee, 0, 1)
    b[`shin${n}`].quaternion.setFromAxisAngle(X, bend(b[`thigh${n}`].quaternion, goal, z.thigh, z.shin, 1))
    q2.copy(b.hips.quaternion).multiply(b[`thigh${n}`].quaternion).multiply(b[`shin${n}`].quaternion).invert()
    b[`foot${n}`].quaternion.copy(q2).multiply(foot)
    b[`toes${n}`].quaternion.setFromAxisAngle(X, -f.toes)
    // the cloth in front lies on the thigh, and the one behind is pushed when the leg goes back
    way.set(0, -1, 0).applyQuaternion(b[`thigh${n}`].quaternion)
    const up = Math.atan2(way.z, -way.y)
    this.up[i] = up
    this.wide[i] = Math.max(-0.1, side * Math.atan2(way.x, Math.hypot(way.y, way.z))) * side
  }
  /** How far each thigh is lifted to the front. */
  readonly up: [number, number] = [0, 0]
  private wide: [number, number] = [0, 0]
  /** `sway` = how much the cloth swings by itself, forward and to the side. */
  cloth(sway: number, side: number) {
    const { bones: b, up, wide } = this
    for (const [i, n] of ['L', 'R'].entries()) {
      const a = up[i]
      // cloth is one piece: a thigh that goes up high takes some of the other half along
      e.set(-Math.max(lifted(a), lifted(up[1 - i]) * 0.25) * 0.88 - sway * 0.6, 0, side + wide[i] * 0.9)
      b[`hemF${n}` as Bone].quaternion.setFromEuler(e)
      e.set(lifted(-a) + sway, 0, side + wide[i] * 0.9)
      b[`hemB${n}` as Bone].quaternion.setFromEuler(e)
    }
  }
  private arm(p: Pose, i: 0 | 1, reach: Reach) {
    const { bones: b, z } = this,
      n = i ? 'R' : 'L',
      side = i ? -1 : 1,
      a = p.arms[i],
      { s } = z,
      upper = b[`arm${n}`].quaternion,
      fore = b[`fore${n}`].quaternion
    upper.setFromEuler(e.set(-a.f, -side * a.t, side * a.o, 'ZXY'))
    fore.setFromAxisAngle(X, -a.e)
    if (a.k > 0.001) {
      // where the hand should be, as the chest sees it
      goal.set(side * a.x * s, a.y * s, a.z * s)
      chest.copy(b.spine.quaternion).multiply(b.chest.quaternion)
      if (reach === 'head') {
        head.copy(b.neck.quaternion).multiply(b.head.quaternion)
        // moves were written for a larger head
        goal.multiplyScalar(z.head / (0.37 * s)).applyQuaternion(head)
        goal.add(shift.copy(b.head.position).applyQuaternion(b.neck.quaternion)).add(b.neck.position)
      } else {
        q1.copy(chest).invert()
        goal.sub(b.spine.position).sub(shift.copy(b.chest.position).applyQuaternion(b.spine.quaternion)).applyQuaternion(q1)
      }
      goal.sub(b[`arm${n}`].position)
      pole.set(side * a.ex, a.ey, a.ez)
      const bent = bend(q1, goal, z.arm, z.fore, -1)
      upper.slerp(q1, a.k)
      fore.slerp(q2.setFromAxisAngle(X, -bent), a.k)
    }
    b[`hand${n}`].quaternion.setFromEuler(e.set(-a.hf, -side * a.ht, -side * a.hi, 'YXZ'))
    this.keepOut(n, side)
    b[`fist${n}`].quaternion.setFromEuler(e.set(0, 0, -side * a.grip * 1.5))
    b[`tips${n}`].quaternion.setFromEuler(e.set(0, 0, -side * a.grip * 1.7))
    // lies over the fingers, or stands up
    b[`thumb${n}`].quaternion.setFromEuler(
      e.set(a.thumb * -1.05 + a.grip * (1 - a.thumb) * 0.35, 0, -side * a.grip * (1 - a.thumb) * 0.9),
    )
  }
  /** No hand and no elbow goes into his body, his head or a thigh, whatever a move asks for: the whole arm is turned away as far as it has to be. */
  private keepOut(n: 'L' | 'R', side: 1 | -1) {
    const { bones: b, z } = this,
      { s } = z,
      upper = b[`arm${n}`].quaternion,
      fore = b[`fore${n}`].quaternion,
      from = b[`arm${n}`].position,
      hand = b[`hand${n}`].quaternion,
      long = z.at[`hand${n}`][1] - z.at[`tips${n}`][1]
    head.copy(b.neck.quaternion).multiply(b.head.quaternion)
    unhead.copy(head).invert()
    body.copy(b.spine.quaternion).multiply(b.chest.quaternion)
    unbody.copy(body).invert()
    // the middle of the head, as the chest sees it
    skull.set(0, z.chin + 0.5 * z.head - z.at.head[1], -z.at.head[2]).applyQuaternion(b.head.quaternion).add(b.head.position).applyQuaternion(b.neck.quaternion).add(b.neck.position)
    // where the chest begins, as the hips see it
    trunk.copy(b.chest.position).applyQuaternion(b.spine.quaternion).add(b.spine.position)
    for (const [i, side] of ['L', 'R'].entries()) thighs[i].set(0, -1, 0).applyQuaternion(b[`thigh${side}` as Bone].quaternion)
    for (let round = 0; round < 4; round++) {
      let free = true
      // the elbow, the middle of the forearm, the wrist, the fist, and the ends of the fingers
      for (const [along, palm, thick] of ALONG) {
        if (palm) spot.set(0, -palm * long, 0).applyQuaternion(hand)
        else spot.set(0, 0, 0)
        spot.y -= along * z.fore
        spot.applyQuaternion(fore)
        spot.y -= z.arm
        spot.applyQuaternion(upper)
        seen.copy(spot).add(from)
        let deep = this.inHead(thick * s, 0)
        below.copy(seen).applyQuaternion(body).add(trunk)
        deep = this.inBody(thick * s, deep)
        deep = this.inThigh(thick * s, 0, deep)
        deep = this.inThigh(thick * s, 1, deep)
        if (deep <= 1e-4) continue
        free = false
        axis.crossVectors(spot, out)
        const lever = axis.length()
        // an arm that points straight in goes to its own side
        if (lever < 0.02 * s) axis.set(0, 0, side)
        else axis.divideScalar(lever)
        upper.premultiply(q.setFromAxisAngle(axis, Math.min(0.35, deep / Math.max(0.09 * s, lever))))
      }
      if (free) return
    }
  }
  /** How deep the place `seen` from the chest, `below` from the hips, is in his head. Deeper than `had`: then `out` is the way out of it. */
  private inHead(thick: number, had: number) {
    const H = this.z.head
    joint.copy(seen).sub(skull)
    if (joint.lengthSq() > (0.5 * H + thick) ** 2) return had
    joint.applyQuaternion(unhead)
    const [rx, ry, rz] = [0.415 * H + thick, 0.5 * H + thick, 0.43 * H + thick],
      k = Math.hypot(joint.x / rx, joint.y / ry, joint.z / rz)
    if (k >= 1) return had
    const long = joint.length(),
      deep = k < 0.05 ? rx : long / k - long
    if (deep <= had) return had
    out.set(joint.x / (rx * rx), joint.y / (ry * ry), joint.z / (rz * rz)).normalize().applyQuaternion(head)
    return deep
  }
  private inBody(thick: number, had: number) {
    const { z } = this,
      { s, rings } = z,
      // the upper half turns with the chest, the lower one with the hips
      k = Math.max(0, Math.min(1, (seen.y + 0.12 * s) / (0.14 * s)))
    aside.copy(seen)
    aside.y += z.at.chest[1] - z.at.hips[1]
    joint.copy(below).lerp(aside, k)
    const y = joint.y,
      last = rings.length - 1
    if (y < rings[0][0] || y > rings[last][0] || Math.abs(joint.x) > 0.32 * s) return had
    let i = 0
    while (i < last - 1 && rings[i + 1][0] < y) i++
    const t = (y - rings[i][0]) / (rings[i + 1][0] - rings[i][0]),
      rx = lerp(rings[i][1], rings[i + 1][1], t) + thick,
      rz = lerp(rings[i][2], rings[i + 1][2], t) + thick,
      w = joint.z - lerp(rings[i][3], rings[i + 1][3], t)
    if (Math.abs(joint.x) >= rx || Math.abs(w) >= rz) return had
    // nearly a box with round corners
    const f = (Math.abs(joint.x / rx) ** 2.4 + Math.abs(w / rz) ** 2.4) ** (1 / 2.4),
      edge = Math.min(1, (rings[last][0] - y) / (0.06 * s), (y - rings[0][0]) / (0.03 * s)),
      deep = (1 - f) * Math.min(rx, rz) * edge
    if (deep <= had) return had
    out.set((Math.sign(joint.x) * Math.abs(joint.x / rx) ** 1.4) / rx, 0, (Math.sign(w) * Math.abs(w / rz) ** 1.4) / rz).normalize()
    // back from the hips to the chest
    if (k < 1) out.lerp(way.copy(out).applyQuaternion(unbody), 1 - k)
    return deep
  }
  /** A thigh is a stick from the hip to the knee, with the cloth around it. */
  private inThigh(thick: number, i: 0 | 1, had: number) {
    const { z } = this,
      { s } = z,
      along = thighs[i]
    joint.copy(below).sub(this.bones[i ? 'thighR' : 'thighL'].position)
    const k = Math.max(0.02 * s, Math.min(z.thigh, joint.dot(along))),
      r = (0.104 - 0.04 * Math.max(0, k / z.thigh - 0.75) * 4) * s + thick
    joint.addScaledVector(along, -k)
    const far = joint.length()
    if (r - far <= had) return had
    out.copy(joint).divideScalar(far || 1).applyQuaternion(unbody)
    return r - far
  }
  private face(p: Pose) {
    const { bones: b, z } = this,
      f = p.face,
      h = z.head,
      o = z.at.head,
      put = (n: Bone, x: number, y: number, w: number) => b[n].position.set(z.at[n][0] - o[0] + x * h, z.at[n][1] - o[1] + y * h, z.at[n][2] - o[2] + w * h)
    for (const [n, side, up, lean, lid] of [
      ['L', 1, f.browL, f.slantL, f.lidL],
      ['R', -1, f.browR, f.slantR, f.lidR],
    ] as const) {
      put(`brow${n}`, 0, up * 0.04 - lean * 0.012, -Math.max(0, up) * 0.012)
      b[`brow${n}`].quaternion.setFromEuler(e.set(0, 0, side * lean * 0.34))
      // eyes that laugh are pushed shut from below
      b[`lid${n}`].quaternion.setFromEuler(e.set(lerp(lerp(-0.78, 0.3, lid ** 1.5), 0, f.arcs), 0, 0))
      b[`under${n}`].quaternion.setFromEuler(e.set(lerp(0.86 - 0.3 * f.grin, -0.33, f.arcs), 0, 0))
      b[`gaze${n}`].quaternion.setFromEuler(e.set(-f.y * 0.32, f.x * 0.42, 0, 'YXZ'))
      const one = side < 0 ? f.smirk : f.smirk * 0.15
      put(`corner${n}`, side * (0.03 * f.grin + 0.012 * one - 0.03 * f.puff), 0.035 * f.grin + 0.026 * one + 0.007, -0.02 * f.grin + 0.012 * f.puff)
    }
    put('lip', 0, 0.012 * f.grin + 0.004 * f.puff, 0.014 * f.puff - 0.006 * f.grin)
    // the mouth is a little open as it was made, and this shuts it
    b.jaw.quaternion.setFromEuler(e.set(-0.074 + 0.212 * f.grin + 0.142 * f.puff, 0, 0))
    b.hair.quaternion.setFromEuler(e.set(p.hair * 0.5, 0, 0))
    b.tuft.quaternion.setFromEuler(e.set(p.hair, 0, 0))
  }
}
/** Cloth hangs by itself until the leg reaches it, and from then on it lies on the leg. */
const lifted = (a: number) => {
  const k = Math.max(0, Math.min(1, (a - 0.05) / 0.7))
  return Math.max(0, a) * k * k * (3 - 2 * k)
}
/** How far down the forearm and then the hand, in shares of them, and how thick he is there. */
const ALONG = [
  [0, 0, 0.056],
  [0.5, 0, 0.05],
  [1, 0, 0.042],
  [1, 0.6, 0.052],
  [1, 1.2, 0.042],
] as const
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
