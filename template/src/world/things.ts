/** What stands on the island: ground, water, trees, stones, clouds, crystals. Each one makes its own thing, so the Studio can show it alone. */
import { mirror } from 'backlot'
import * as THREE from 'three'
import { dice, high, SEA } from './ground'
import { ISLAND } from './values'

const plain = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...more })

/** Grass on top, sand where it goes down to the water. */
export function island() {
  const field = new THREE.PlaneGeometry(ISLAND.size * 2.3, ISLAND.size * 2.3, 76, 76),
    at = field.attributes.position as THREE.BufferAttribute,
    tint = new Float32Array(at.count * 3),
    grass = new THREE.Color(ISLAND.grass),
    sand = new THREE.Color(ISLAND.sand),
    c = new THREE.Color()
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      z = -at.getY(i),
      y = high(x, z),
      far = Math.hypot(x, z) / ISLAND.size
    at.setXYZ(i, x, y, z)
    c.copy(grass)
      .multiplyScalar(0.92 + dice(i) * 0.14)
      .lerp(sand, THREE.MathUtils.smoothstep(far + (dice(i + 9) - 0.5) * 0.05, 0.78, 0.86))
    c.toArray(tint, i * 3)
  }
  field.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  field.computeVertexNormals()
  return new THREE.Mesh(field, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
}
/** The sea, which shows the island and the sky, and foam around the island that comes and goes. */
export function sea() {
  const object = new THREE.Group(),
    round = (r: number, m: THREE.Material) =>
      new THREE.Mesh(new THREE.CircleGeometry(r, 128).rotateX(-Math.PI / 2), m),
    water = mirror(round(260, new THREE.MeshStandardMaterial({ color: ISLAND.sea, roughness: 0.12 })), {
      ...{ strength: 0.5, ripple: 0.6 },
    }),
    foam = round(
      ISLAND.size * 1.02,
      new THREE.MeshBasicMaterial({ color: '#dff6fb', transparent: true, opacity: 0.55 }),
    )
  water.position.y = SEA - 0.03
  foam.position.y = SEA
  object.add(water, foam)
  let t = 0
  return {
    object,
    step(secs: number) {
      t += secs
      foam.scale.setScalar(1 + 0.025 * Math.sin(t * 0.9))
    },
  }
}
const TRUNK = new THREE.CylinderGeometry(0.13, 0.2, 1.2, 7),
  LEAVES = [1.15, 0.95, 0.68].map((r) => new THREE.ConeGeometry(r, 1.25, 8))
/** Its crown bends a little in the wind; the trunk stays in the ground. */
export function tree(k = 0.5) {
  const object = new THREE.Group(),
    crown = new THREE.Group(),
    trunk = new THREE.Mesh(TRUNK, plain('#8a5a3c')),
    green = new THREE.Color('#3f9a57').lerp(new THREE.Color('#79b64a'), k)
  trunk.position.y = 0.5
  LEAVES.forEach((g, i) => {
    const m = new THREE.Mesh(
      g,
      plain(
        `#${green
          .clone()
          .multiplyScalar(0.88 + i * 0.1)
          .getHexString()}`,
      ),
    )
    m.position.y = 0.55 + i * 0.68
    m.rotation.y = i * 0.7 + k * 5
    crown.add(m)
  })
  crown.position.y = 0.85
  object.add(trunk, crown)
  object.scale.setScalar(0.72 + k * 0.4)
  let t = k * 20
  return {
    object,
    step(secs: number) {
      t += secs
      crown.rotation.z = 0.035 * Math.sin(t * 1.3) + 0.015 * Math.sin(t * 3.1)
      crown.rotation.x = 0.025 * Math.sin(t * 1.1 + 1)
    },
  }
}
export function stone(k = 0.5) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), plain('#9aa3a8'))
  m.scale.set(0.8 + k * 0.7, 0.5 + k * 0.4, 0.8 + (1 - k) * 0.6)
  m.rotation.y = k * 9
  return m
}
export function cloud(k = 0.5) {
  const object = new THREE.Group(),
    white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#5d6f7a' })
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), white)
    m.position.set((i - 2) * 1.15, dice(k * 50 + i) * 0.5, dice(k * 70 + i) * 0.8)
    m.scale.setScalar(1.3 - Math.abs(i - 2) * 0.3)
    m.scale.y *= 0.62
    object.add(m)
  }
  return object
}
const GEM = new THREE.OctahedronGeometry(0.34, 0)
/** Turns and floats; `take` lets it shoot up and go. */
export class Crystal {
  readonly object = new THREE.Group()
  private gem = new THREE.Mesh(
    GEM,
    plain('#ffd24a', { emissive: '#8a5200', emissiveIntensity: 0.8, roughness: 0.3 }),
  )
  private t: number
  private gone = -1
  constructor(k = 0.5) {
    this.t = k * 10
    this.gem.scale.y = 1.45
    this.object.add(this.gem)
    this.step(0)
  }
  get taken() {
    return this.gone >= 0
  }
  take() {
    if (!this.taken) this.gone = 0
  }
  step(secs: number) {
    this.t += secs
    this.gem.rotation.y = this.t * 1.8
    this.gem.position.y = 0.85 + 0.12 * Math.sin(this.t * 2.4)
    if (!this.taken) return
    this.gone += secs * 2.4
    const k = Math.min(1, this.gone)
    this.gem.rotation.y += k * 9
    this.gem.position.y += k * 1.5
    this.object.scale.setScalar(Math.max(0.001, (1 + Math.sin(k * Math.PI) * 0.5) * (1 - k * k)))
    this.object.visible = k < 1
  }
}
