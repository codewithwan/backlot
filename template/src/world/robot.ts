/** The robot: a few round shapes, moved by hand. It looks ahead, leans into its way, swings arms and legs, and folds up a little when it lands. */
import * as THREE from 'three'
import { ROBOT } from './values'

const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...more })
const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(x, y, z)
  return mesh
}
/** Moves `now` towards `to`, equally fast at any number of pictures a second. */
export const ease = (now: number, to: number, pace: number, secs: number) =>
  to + (now - to) * Math.exp(-pace * secs)

/** Something that swings around its upper end. */
function limb(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, long: number) {
  const at = new THREE.Group()
  at.position.set(x, y, 0)
  at.add(part(g, m, 0, -long, 0))
  return at
}
export class Robot {
  readonly object = new THREE.Group()
  private body = new THREE.Group()
  private head = new THREE.Group()
  private shell = paint(ROBOT.colour)
  private trim = paint(ROBOT.trim)
  private eye = paint('#0c1a20', { emissive: ROBOT.eyes, emissiveIntensity: 1.6 })
  private eyes: THREE.Mesh[]
  private legs: THREE.Group[]
  private arms: THREE.Group[]
  private lamp: THREE.Mesh
  private t = 0
  private phase = 0
  private pace = 0
  private squash = 0
  constructor() {
    const { shell, trim, eye } = this,
      dark = paint('#2b3640'),
      ball = (r: number) => new THREE.SphereGeometry(r, r > 0.3 ? 40 : 20, r > 0.3 ? 28 : 14),
      leg = new THREE.CapsuleGeometry(0.11, 0.18, 4, 12),
      arm = new THREE.CapsuleGeometry(0.075, 0.24, 4, 12)
    this.legs = [-0.17, 0.17].map((x) => limb(leg, dark, x, 0.42, 0.2))
    for (const l of this.legs) {
      const foot = part(ball(0.15), trim, 0, -0.34, 0.05)
      foot.scale.set(1, 0.6, 1.35)
      l.add(foot)
    }
    this.arms = [-0.43, 0.43].map((x) => limb(arm, dark, x, 0.88, 0.2))
    for (const a of this.arms) a.add(part(ball(0.105), trim, 0, -0.42, 0))
    const chest = part(new THREE.CapsuleGeometry(0.36, 0.2, 8, 24), shell, 0, 0.74, 0),
      belt = part(new THREE.TorusGeometry(0.355, 0.045, 10, 28), trim, 0, 0.62, 0),
      // dark between two white parts, or the shadow of the head looks like a gap
      collar = part(new THREE.TorusGeometry(0.25, 0.06, 10, 28), dark, 0, 1.1, 0),
      // a piece cut from a ball just larger than the head, so its edge is clean
      glass = new THREE.SphereGeometry(0.426, 36, 10, 0, Math.PI * 2, 0, 0.88).rotateX(Math.PI / 2),
      face = part(glass, paint('#16222a', { roughness: 0.25 }))
    collar.rotation.x = belt.rotation.x = Math.PI / 2
    face.scale.set(1.08, 0.88, 0.95)
    const skull = part(ball(0.42), shell)
    skull.scale.set(1.08, 0.88, 0.95)
    this.eyes = [-0.15, 0.15].map((x) => part(ball(0.075), eye, x, 0.03, 0.378))
    const wire = part(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 8), dark, 0, 0.46, 0)
    this.lamp = part(ball(0.065), eye, 0, 0.61, 0)
    const ears = [-0.45, 0.45].map((x) => {
      const e = part(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 18), trim, x, 0, 0)
      e.rotation.z = Math.PI / 2
      return e
    })
    this.head.position.y = 1.38
    this.head.add(skull, face, wire, this.lamp, ...ears, ...this.eyes)
    this.body.add(chest, belt, collar, this.head, ...this.arms)
    this.object.add(this.body, ...this.legs)
  }
  /** `pace` 0 to 1 = standing to running, `air` = how fast it goes up, or null on the ground. */
  step(secs: number, pace: number, air: number | null) {
    this.t += secs
    this.pace = ease(this.pace, pace, 12, secs)
    this.phase += secs * (4 + 9 * this.pace)
    this.squash = ease(this.squash, 0, 9, secs)
    const { t, phase, body, head, legs, arms } = this,
      k = this.pace,
      up = air !== null,
      swing = Math.sin(phase) * 0.95 * k,
      breath = Math.sin(t * 2.2) * (1 - k)
    this.shell.color.set(ROBOT.colour)
    this.trim.color.set(ROBOT.trim)
    this.eye.emissive.set(ROBOT.eyes)
    legs[0].rotation.x = ease(legs[0].rotation.x, up ? 0.7 : swing, 18, secs)
    legs[1].rotation.x = ease(legs[1].rotation.x, up ? -0.35 : -swing, 18, secs)
    arms.forEach((a, i) => {
      const side = i ? 1 : -1
      a.rotation.x = ease(a.rotation.x, up ? -0.5 : side * swing, 14, secs)
      a.rotation.z = ease(a.rotation.z, up ? side * 1.9 : side * (0.16 + 0.05 * breath), 12, secs)
    })
    body.position.y = Math.abs(Math.cos(phase)) * 0.09 * k + breath * 0.012 - this.squash * 0.2
    body.rotation.x = ease(body.rotation.x, up ? -0.08 : 0.2 * k, 8, secs)
    body.rotation.y = Math.sin(phase) * 0.12 * k
    body.scale.set(1 + this.squash * 0.18, 1 - this.squash * 0.22, 1 + this.squash * 0.18)
    head.rotation.x = -0.14 * k + Math.sin(phase * 2) * 0.03 * k
    head.rotation.y = Math.sin(t * 0.7) * Math.sin(t * 0.31) * 0.5 * (1 - k)
    this.lamp.scale.setScalar(1 + 0.18 * Math.sin(t * 5))
    // blinks every few seconds
    const shut = t % 3.7 < 0.12 ? 0.1 : 1
    for (const e of this.eyes) e.scale.set(1, shut, 0.6)
  }
  /** It has come down, 0 to 1 = how hard. */
  land(hard: number) {
    this.squash = Math.min(1, hard)
  }
}
