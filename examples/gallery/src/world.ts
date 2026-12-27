/** One of everything the engine can draw, on a floor that shines. Whoever changes the renderer compares this in the engine and in a browser. */
import { mirror, model, Moves, rim, sky, soft, Sun, type World } from 'backlot'
import * as THREE from 'three'

const standard = (how: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(how)
/** Squares, for the floor and the box. */
function squares(a: number[], b: number[], many: number) {
  const size = many * 8,
    data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) data.set([...(((x >> 3) + (y >> 3)) % 2 ? a : b), 255], (y * size + x) * 4)
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
/** A soft round spot. */
function dot() {
  const size = 32,
    data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const far = Math.hypot((i % size) - 15.5, Math.floor(i / size) - 15.5) / 16
    data.set([255, 255, 255, Math.max(0, 1 - far) ** 2 * 255], i * 4)
  }
  const t = new THREE.DataTexture(data, size, size)
  t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
export class Gallery implements World {
  scene = new THREE.Scene()
  private t = 0
  private sun = new Sun({ from: [5, 7, 4], strength: 3.2, around: 8 })
  private lizard: Moves | null = null
  private knot: THREE.Mesh

  constructor() {
    const { scene } = this,
      { dome, picture } = sky({
        ...{ top: '#3b6ea8', horizon: '#ffd9b0', ground: '#5b4a4a' },
        sun: { from: [5, 3, -4], size: 2 },
      })
    scene.add(dome, this.sun, new THREE.HemisphereLight('#ffffff', '#8a7a70', 0.2))
    scene.environment = picture
    scene.environmentIntensity = 0.45
    const floor = squares([120, 110, 116], [84, 78, 88], 8)
    floor.repeat.set(3, 3)
    const ground = mirror(
      new THREE.Mesh(
        new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2),
        standard({ map: floor, roughness: 0.25 }),
      ),
      { strength: 0.35 },
    )
    ground.receiveShadow = true
    scene.add(ground)
    this.knot = this.put(
      new THREE.TorusKnotGeometry(0.55, 0.19, 160, 24),
      standard({ color: '#ffb648', roughness: 0.18, metalness: 1 }),
      [-2.6, 1.15, -0.4],
    )
    for (const [i, roughness] of [0.05, 0.35, 0.8].entries())
      this.put(
        new THREE.SphereGeometry(0.42, 48, 24),
        standard({ color: i === 1 ? '#e8554e' : '#dfe6ee', roughness, metalness: i === 1 ? 0 : 1 }),
        [-1.1 + i * 1.1, 0.42, -2.1],
      )
    this.box()
    // light goes into the first one like into wax, and catches the edge of the second
    this.put(
      new THREE.SphereGeometry(0.36, 48, 24),
      soft(standard({ color: '#e8a07c', roughness: 0.6 }), { strength: 0.9 }),
      [-1.7, 0.36, 1.5],
    )
    this.put(
      new THREE.SphereGeometry(0.36, 48, 24),
      rim(standard({ color: '#3a3f66', roughness: 0.7 }), { color: '#8fd0ff', strength: 0.9 }),
      [1.5, 0.36, 1.7],
    )
    this.lines()
    this.lamp()
  }
  private put(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], at: [number, number, number]) {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(...at)
    mesh.castShadow = mesh.receiveShadow = true
    this.scene.add(mesh)
    return mesh
  }
  /** Another material on every side. */
  private box() {
    const sides = ['#f4f1e8', '#49b6a4', '#e8554e', '#ffb648', '#5b7fd6', '#c9a0e0'],
      m = sides.map((color, i) =>
        standard({ color, map: i % 2 ? null : squares([255, 255, 255], [190, 190, 190], 4) }),
      )
    this.put(new THREE.BoxGeometry(1, 1, 1), m, [2.7, 0.5, -0.7]).rotation.y = 0.5
    this.put(
      new THREE.CapsuleGeometry(0.3, 0.7, 8, 24),
      new THREE.MeshToonMaterial({ color: '#ff8a5c' }),
      [3, 0.65, 1.1],
    )
  }
  private lines() {
    const ring = Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2
      return new THREE.Vector3(Math.cos(a) * 1.1, 1.15, Math.sin(a) * 1.1)
    })
    const loop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ring),
      new THREE.LineBasicMaterial({ color: '#fff2d0' }),
    )
    loop.position.set(-2.6, 0, -0.4)
    this.scene.add(loop)
    const map = dot()
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          ...{ map, color: '#ffe0a0', transparent: true, depthWrite: false },
          blending: THREE.AdditiveBlending,
        }),
      )
      s.position.set(Math.sin(i * 2.4) * 3.4, 1.4 + (i % 3) * 0.5, Math.cos(i * 1.7) * 2.2 - 0.6)
      s.scale.setScalar(0.35)
      this.scene.add(s)
    }
  }
  private lamp() {
    const l = new THREE.SpotLight('#7fb8ff', 160, 14, 0.5, 0.5)
    l.position.set(-3.5, 4.5, 3.5)
    l.target.position.set(-0.4, 0, 1)
    l.castShadow = true
    this.scene.add(l, l.target)
  }
  async load() {
    const it = await model('/assets/lizard.glb')
    it.position.set(0, 0, 0.7)
    it.rotation.y = -0.35
    this.scene.add(it)
    this.lizard = new Moves(it)
    this.lizard.play('walk')
  }
  step(secs: number, camera: THREE.PerspectiveCamera) {
    this.t += secs
    this.lizard?.step(secs)
    this.knot.rotation.y = this.t * 0.4
    camera.position.set(Math.sin(this.t * 0.1) * 1.6, 2.6, 6.6)
    camera.lookAt(0, 0.7, -0.3)
  }
}
