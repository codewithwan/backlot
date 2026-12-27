/** The ball: an old one of leather, more field than white, or one of thin plastic from the shop. It goes where a move puts it, and rolls as far as it goes. */
import * as THREE from 'three'
import type { Pose } from './body/pose'
import { BALL } from './moves/gait'

/** What they play with, with its name on a button. */
export const BALLS = [
  ['plastic', 'Plastic ball'],
  ['leather', 'Leather ball'],
] as const
export type Kind = (typeof BALLS)[number][0]

/** The twelve dark pieces of a ball sit at the corners of an icosahedron. */
function skin() {
  const g = new THREE.IcosahedronGeometry(BALL, 5),
    at = g.attributes.position,
    corners = new THREE.IcosahedronGeometry(1, 0).attributes.position,
    tint = new Float32Array(at.count * 3),
    v = new THREE.Vector3(),
    m = new THREE.Vector3(),
    q = new THREE.Vector3(),
    [light, dark, dust] = ['#f3e6cb', '#4a3830', '#c79a68'].map((c) => new THREE.Color(c)),
    c = new THREE.Color()
  // one colour for each side of it, so the pieces have clean edges
  for (let i = 0; i < at.count; i += 3) {
    m.set(0, 0, 0)
    for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(at, i + j))
    m.normalize()
    let close = 0
    for (let j = 0; j < corners.count; j++) close = Math.max(close, m.dot(q.fromBufferAttribute(corners, j).normalize()))
    c.copy(light).lerp(dust, 0.18 + 0.16 * Math.sin(m.x * 5 + 1) * Math.sin(m.y * 4 + m.z * 3))
    if (close > 0.945) c.copy(dark)
    for (let j = 0; j < 3; j++) c.toArray(tint, (i + j) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(at.array, (n) => n / BALL), 3))
  return g
}
/** Red and white slices from pole to pole. */
function plastic() {
  const g = new THREE.SphereGeometry(BALL, 40, 24).toNonIndexed(),
    at = g.attributes.position,
    tint = new Float32Array(at.count * 3),
    m = new THREE.Vector3(),
    v = new THREE.Vector3(),
    [red, white, dust] = ['#e2352c', '#fff4e4', '#c79a68'].map((c) => new THREE.Color(c)),
    c = new THREE.Color()
  for (let i = 0; i < at.count; i += 3) {
    m.set(0, 0, 0)
    for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(at, i + j))
    m.normalize()
    const slice = Math.floor(((Math.atan2(m.z, m.x) / (Math.PI * 2) + 1) % 1) * 10)
    c.copy(Math.abs(m.y) > 0.965 ? white : slice % 2 ? red : white)
    c.lerp(dust, 0.05 + 0.05 * Math.sin(m.x * 5 + 1) * Math.sin(m.y * 4 + m.z * 3))
    for (let j = 0; j < 3; j++) c.toArray(tint, (i + j) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  return g
}
const shapes: Partial<Record<Kind, THREE.BufferGeometry>> = {},
  shapeOf = (k: Kind) => (shapes[k] ??= k === 'leather' ? skin() : plastic())
const SKINS: Record<Kind, THREE.Material> = {
    leather: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    plastic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }),
  },
  AXIS = new THREE.Vector3(),
  Q = new THREE.Quaternion()
export class Ball {
  readonly object: THREE.Mesh
  private was = new THREE.Vector3()
  constructor(kind: Kind = 'leather') {
    this.object = new THREE.Mesh(shapeOf(kind), SKINS[kind])
    this.object.name = 'ball'
    this.object.castShadow = this.object.receiveShadow = true
    // it may fly out of the picture: that does not make its owner any larger
    this.object.userData.lens = false
  }
  /** Another ball in the same place. */
  use(kind: Kind) {
    this.object.geometry = shapeOf(kind)
    this.object.material = SKINS[kind]
  }
  /** It is at this place now, and has rolled there. */
  roll(x: number, y: number, z: number) {
    const { object: o, was } = this,
      [dx, dz] = [x - was.x, z - was.z],
      far = Math.hypot(dx, dz)
    if (far > 1e-5 && far < 1) o.quaternion.premultiply(Q.setFromAxisAngle(AXIS.set(dz / far, 0, -dx / far), far / BALL))
    o.position.set(x, y, z)
    was.copy(o.position)
  }
  /** Where a pose wants it. `pace` = how fast its owner goes, because the ball rolls that far as well. */
  put({ x, y, z, size }: Pose['ball'], s: number, secs: number, pace: number) {
    const { object: o, was } = this
    o.visible = size > 0.01
    o.scale.setScalar(Math.max(0.001, size))
    o.position.set(x * s, (y - BALL) * s + BALL * Math.max(0.001, size), z * s)
    if (secs) {
      const [dx, dz] = [o.position.x - was.x, o.position.z - was.z + pace * secs],
        far = Math.hypot(dx, dz)
      if (far > 1e-5 && far < 1) o.quaternion.premultiply(Q.setFromAxisAngle(AXIS.set(dz / far, 0, -dx / far), far / BALL))
    }
    was.copy(o.position)
  }
}
