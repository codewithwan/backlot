/** The stage: one thing of the game, a camera that may stand anywhere, and a clock that only moves when it is told to. The live view and Lens use
    the same one, so a person and an AI see the same. */
import * as THREE from 'three'
import { alike } from '../../kit/alike'
import { Glow } from '../../kit/glow'
import { LIGHT } from '../../kit/light'
import { shadows, Sun } from '../../kit/shade'
import type { Look, SoundFile, Target } from '../../lens/target'
import {
  type Box,
  boxOf,
  isEmpty,
  middleOf,
  type Node,
  nothing,
  pointsOf,
  sizeOf,
  standOff,
} from '../../lens/three/nodes'
import type { Made, Shown } from '../thing'

const PLAIN = new THREE.Color('#8f9aa6'),
  OPEN = 28,
  /** Larger than this it is ground or sky, and not the thing. */
  HUGE = 160
const daylight = () => {
  return [
    new Sun({ from: [3, 6, 4], color: '#fff4e0', strength: 3 }),
    new THREE.HemisphereLight('#dfeaff', '#8a8378', 1.6),
  ]
}
export class Stage implements Target {
  private gl = alike(new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }))
  readonly canvas = this.gl.domElement
  private soft = new Glow()
  private camera = new THREE.PerspectiveCamera(OPEN, 1.5, 0.05, 900)
  /** Around things that are no world of their own. */
  private room = new THREE.Scene()
  private grid = new THREE.GridHelper(1, 10, '#84909b', '#89939f')
  /** Seen only where a shadow falls, so that a thing stands somewhere. */
  private floor = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.32 }),
  )
  private light = new THREE.Group()
  private made: Made | null = null
  private box: Box = nothing()
  private known = new Map<string, Box>()
  constructor(
    readonly project: string,
    private shown: Shown,
    private files: readonly SoundFile[] = [],
  ) {
    this.gl.toneMapping = THREE.NoToneMapping
    this.gl.info.autoReset = false
    this.light.add(...(shown.light?.() ?? daylight()))
    this.grid.userData.lens = this.floor.userData.lens = false
    this.floor.receiveShadow = true
    this.floor.name = 'floor'
    this.room.add(this.light, this.grid)
  }
  subjects = () => this.shown.things
  sounds = () => this.files
  private drop() {
    if (!this.made) return
    this.grid.removeFromParent()
    this.floor.removeFromParent()
    this.made.object.removeFromParent()
    this.made.dispose?.()
    this.made = null
  }
  open(id: string, moment = '') {
    const thing = this.shown.things.find((t) => t.id === id),
      which = moment || (thing?.moments?.[0]?.[0] ?? '')
    if (!thing) throw new Error(`there is no "${id}"`)
    this.drop()
    const key = `${id} ${which}`
    if (!this.known.has(key)) {
      // played once beforehand, to know how much room it needs
      this.set(thing.make(which))
      const b = nothing()
      for (let i = 0; i < 90; i++) {
        if (i % 6 === 0) this.grow(b)
        this.made!.step?.(1 / 30)
      }
      this.known.set(key, b)
      this.drop()
    }
    this.box = this.known.get(key)!
    this.set(thing.make(which))
  }
  private set(m: Made) {
    this.made = m
    if (!(m.object instanceof THREE.Scene)) this.room.add(m.object)
    this.scene.add(this.grid)
    if (this.scene === this.room) this.stand(m.object)
  }
  /** A thing alone gets a floor and a shadow, unless it brings its own light. */
  private stand(o: THREE.Object3D) {
    const sun = this.light.children.find((l) => l instanceof Sun),
      b = this.space(),
      [x, , z] = middleOf(b),
      wide = Math.max(...[0, 1, 2].map((k) => b.max[k] - b.min[k]), 0.1)
    if (!(sun instanceof Sun)) return
    if (![...o.children, o].some((t) => t.castShadow)) shadows(o)
    this.room.add(this.floor)
    this.floor.scale.setScalar(wide * 3)
    this.floor.position.set(x, b.min[1] - wide * 0.001, z)
    sun.reach(wide * 1.6)
    sun.follow(new THREE.Vector3(x, b.min[1], z))
  }
  private get scene(): THREE.Scene {
    const o = this.made?.object
    return o instanceof THREE.Scene ? o : this.room
  }
  private grow(into: Box) {
    const o = this.made!.object
    o.updateMatrixWorld(true)
    this.grid.removeFromParent()
    this.floor.removeFromParent()
    boxOf(o as unknown as Node, into, HUGE)
  }
  resize(width: number, height: number) {
    this.gl.setPixelRatio(1)
    this.gl.setSize(width, height, false)
    this.camera.aspect = width / height
  }
  private space(): Box {
    return isEmpty(this.box) ? { min: [-1, -1, -1], max: [1, 1, 1] } : this.box
  }
  step(dt: number, look: Look) {
    const { made, camera, scene } = this
    if (!made) return
    if (dt > 0) made.step?.(dt)
    const b = this.space(),
      c = middleOf(b),
      tan = Math.tan((OPEN * Math.PI) / 360),
      far = standOff(b, look.yaw, look.pitch, tan, camera.aspect) * 1.08 * look.zoom,
      cp = Math.cos(look.pitch)
    camera.position.set(
      c[0] + Math.sin(look.yaw) * cp * far,
      c[1] + Math.sin(look.pitch) * far,
      c[2] + Math.cos(look.yaw) * cp * far,
    )
    camera.near = Math.max(0.02, far * 0.02)
    camera.far = far * 4 + 400
    camera.updateProjectionMatrix()
    camera.lookAt(c[0], c[1], c[2])
    this.gl.info.reset()
    const { background, fog } = scene
    if (look.whole) {
      const wide = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2], 0.5) * 1.6
      this.grid.scale.setScalar(wide)
      this.grid.position.set(c[0], b.min[1], c[2])
      scene.background = PLAIN
      scene.fog = null
    } else if (scene === this.room) scene.background = PLAIN
    this.grid.visible = look.whole
    this.film(scene)
    // a world keeps what is its own
    scene.background = background
    scene.fog = fog
  }
  /** As the game films it, so that both look alike. */
  private film(scene: THREE.Scene) {
    const { glow = 0, corners = 0, tone = 0, exposure = 1 } = this.made?.film?.() ?? {}
    LIGHT.uFilm.value.set(tone, exposure)
    if (glow || corners) this.soft.draw(this.gl, scene, this.camera, { glow, edge: corners })
    else this.gl.render(scene, this.camera)
  }
  points = () => {
    // a stone is allowed to stand still
    if (!this.made?.step) return []
    this.made.object.updateMatrixWorld(true)
    return pointsOf(this.made.object as unknown as Node)
  }
  signals = () => this.made?.signals?.() ?? {}
  size = () => sizeOf(this.space())
  /** Width, height and depth, in the measure of the game. */
  sizes = () => [0, 1, 2].map((k) => this.space().max[k] - this.space().min[k])
  count = () => ({ triangles: this.gl.info.render.triangles, draws: this.gl.info.render.calls })
  close() {
    this.drop()
    this.soft.dispose()
    this.gl.dispose()
    // a page may only have a few of these, and gives them back late
    this.gl.forceContextLoss()
  }
}
