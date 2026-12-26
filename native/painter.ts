/** Walks over the scene and tells the engine what to draw. Takes the place of three.js' own renderer: the scene, its shapes and
    its shaders stay what they are. */
import * as THREE from 'three'
import { native } from './engine'
import { type Shader, translate, width } from './glsl'
import { bytesOf, Orders, put, smaller, Values } from './numbers'
import { settle } from './settle'
import { shine, twin } from '../kit/materials'

type Thing = THREE.Mesh | THREE.Points
type Kept = { id: number; version: number }
type Pipe = { id: number; shader: Shader }
type Entry = { thing: Thing; material: THREE.ShaderMaterial; order: number; z: number }
export type View = { camera: THREE.PerspectiveCamera; x: number; y: number; w: number; h: number }
/** Part of the menus, or a world seen through a window. `dark` = only its shape can be seen. */
type Soft = { glow: number; edge: number; scale: number } | null
export type Job =
  { menu: number } | { scene: THREE.Scene; view: View; front: boolean; dark: boolean; soft: Soft }

const VIEW = 0,
  DRAW = 1,
  MENU = 2,
  GLOW = 3,
  CUT = 4

export class Painter {
  private ids = 0
  private buffers = new WeakMap<object, Kept>()
  /** Shapes that nobody has any more leave the graphics card too. */
  private gone = new FinalizationRegistry<number>((id) => native.forget(id))
  private pictures = new WeakMap<object, number>()
  private pipes = new Map<string, Pipe | null>()
  /** Materials that are drawn the same way share a name, so the card learns every way only once. */
  private names = new WeakMap<object, number>()
  private ways = new Map<string, number>()
  /** Every material by itself, for its own values. */
  private own = new WeakMap<object, number>()
  private orders = new Orders()
  private values = new Values()
  private looks = new Map<string, number>()
  private cone = new THREE.Frustum()
  private m = new THREE.Matrix4()
  private v = new THREE.Vector3()
  private dark = false
  private lights: THREE.Light[] = []
  private lists: { solid: Entry[]; clear: Entry[] } = { solid: [], clear: [] }

  private buffer(a: THREE.BufferAttribute, index = false) {
    const had = this.buffers.get(a)
    if (had && had.version === a.version) return had.id
    const id = had?.id ?? ++this.ids,
      raw = a.array as Float32Array | Uint32Array,
      data = index
        ? raw instanceof Uint32Array
          ? raw
          : new Uint32Array(raw)
        : raw instanceof Float32Array
          ? raw
          : new Float32Array(raw)
    native.buffer(id, bytesOf(data))
    if (!had) this.gone.register(a, id)
    this.buffers.set(a, { id, version: a.version })
    return id
  }
  private picture(m: THREE.ShaderMaterial) {
    const t = Object.values(m.uniforms).find((u) => (u.value as THREE.Texture)?.isTexture)?.value as
      THREE.DataTexture | undefined
    if (!t) return 0
    let id = this.pictures.get(t)
    if (id === undefined) {
      id = ++this.ids
      const { width: w, height: h, data } = t.image as { width: number; height: number; data: Uint8Array }
      native.texture(id, w, h, smaller(w, h, data), t.magFilter === THREE.NearestFilter)
      this.pictures.set(t, id)
    }
    return id
  }
  private name(m: THREE.ShaderMaterial) {
    let n = this.names.get(m)
    if (n === undefined) {
      const way = [m.vertexShader, m.fragmentShader, JSON.stringify(m.defines ?? null), m.transparent]
        .concat([m.blending, m.depthTest, m.depthWrite, m.side] as never[])
        .join('\n')
      n = this.ways.get(way) ?? ++this.ids
      this.ways.set(way, n)
      this.names.set(m, n)
    }
    return n
  }
  /** The way to draw this material on this kind of shape. Null when the card refused it: said once, then left out. */
  private pipe(m: THREE.ShaderMaterial, thing: Thing, flipped: boolean) {
    const g = thing.geometry,
      points = thing instanceof THREE.Points,
      instanced = thing instanceof THREE.InstancedMesh
    let key = `${this.name(m)} ${+points}${+instanced}${+flipped}${+this.dark}`
    for (const k in g.attributes) key += ` ${k}${g.attributes[k].itemSize}`
    const had = this.pipes.get(key)
    if (had !== undefined) return had
    let made: Pipe | null = null
    try {
      const shader = translate({
        vertex: m.vertexShader,
        fragment: this.dark ? dark(m.fragmentShader) : m.fragmentShader,
        instanced,
        points,
        defines: m.defines,
      })
      const lanes = shader.inputs.flatMap((i) => {
        if (i.type === 'mat4') return [64, 1, 4, ...[0, 1, 2, 3].flatMap((k) => [i.place + k, k * 16, 4])]
        const a = lane(thing, i.name)
        if (!a) throw new Error(`the shape has no ${i.name}`)
        return [
          a.itemSize * 4,
          +(points || !!(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute),
          1,
          i.place,
          0,
          Math.min(a.itemSize, width(i.type)),
        ]
      })
      const blend = !m.transparent ? 0 : m.blending === THREE.AdditiveBlending ? 2 : 1,
        side = points || m.side === THREE.DoubleSide ? 0 : m.side === THREE.BackSide ? 2 : 1
      made = { id: ++this.ids, shader }
      native.pipeline(
        made.id,
        shader.vertex,
        shader.fragment,
        new Uint32Array(lanes),
        new Uint32Array([blend, +m.depthTest, +m.depthWrite, side, +flipped]),
      )
    } catch (e) {
      console.warn(`cannot draw ${thing.type} ${thing.name}:`, String(e).slice(0, 1500))
      made = null
    }
    this.pipes.set(key, made)
    return made
  }
  /** The values of a material, once for every picture. A material that sets a value `uGone` in `onBeforeRender` has them for every thing by itself. */
  private look(m: THREE.ShaderMaterial, { shader: s, id }: Pipe) {
    if (!this.own.has(m)) this.own.set(m, ++this.ids)
    const key = `${this.own.get(m)} ${id} ${m.uniforms.uGone?.value ?? 0}`,
      had = this.looks.get(key)
    if (had !== undefined) return had
    const at = this.values.room(Math.max(1, s.bytes / 4))
    for (const v of s.values) put(this.values.list, at + v.at / 4, m.uniforms[v.name]?.value, v.many)
    this.looks.set(key, at * 4)
    return at * 4
  }
  private gather(o: THREE.Object3D) {
    if (!o.visible) return
    const t = o as Thing
    if ((t as THREE.Mesh).isMesh || (t as THREE.Points).isPoints) {
      const material = twin(t)
      if (material.visible && (!t.frustumCulled || this.cone.intersectsObject(t))) {
        this.v.setFromMatrixPosition(t.matrixWorld).applyMatrix4(this.m)
        const e = { thing: t, material, order: t.renderOrder, z: this.v.z }
        ;(material.transparent ? this.lists.clear : this.lists.solid).push(e)
      }
    }
    if ((o as THREE.Light).isLight) this.lights.push(o as THREE.Light)
    for (const c of o.children) this.gather(c)
  }
  private thing({ thing, material }: Entry, least = 0) {
    const g = thing.geometry as THREE.InstancedBufferGeometry,
      p = this.pipe(material, thing, thing.matrixWorld.determinant() < 0)
    if (!p) return
    const points = thing instanceof THREE.Points,
      copies = Math.max(
        least,
        thing instanceof THREE.InstancedMesh
          ? thing.count
          : g.isInstancedBufferGeometry
            ? g.instanceCount
            : 1,
      ),
      all = g.index ? g.index.count : g.attributes.position.count,
      first = g.drawRange.start,
      count = Math.min(all - first, g.drawRange.count)
    if (!copies || count <= 0) return
    const at = this.values.room(16)
    this.values.list.set(thing.matrixWorld.elements, at)
    const { orders } = this
    // as three.js does it: a thing may set the values of its material just before it is drawn
    thing.onBeforeRender(null!, null!, null!, g, material, null!)
    const look = this.look(material, p)
    thing.onAfterRender(null!, null!, null!, g, material, null!)
    orders.put(DRAW, p.id, this.picture(material), look, at * 4, p.shader.inputs.length)
    for (const i of p.shader.inputs)
      orders.put(
        this.buffer(i.type === 'mat4' ? (thing as THREE.InstancedMesh).instanceMatrix : lane(thing, i.name)!),
      )
    this.drawn.calls++
    this.drawn.triangles += (points ? 2 * count : count / 3) * (copies === Infinity ? 1 : copies)
    if (points) orders.put(0, 0, 6, count)
    else orders.put(g.index ? this.buffer(g.index, true) : 0, first, count, copies === Infinity ? 1 : copies)
  }
  /** One look at the scene, on a part of the picture. */
  private view(scene: THREE.Object3D, { camera, x, y, w, h }: View, front: boolean) {
    camera.updateMatrixWorld()
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.cone.setFromProjectionMatrix(this.m)
    const at = this.values.room(40),
      q = this.values.list
    q.set(camera.projectionMatrix.elements, at)
    q.set(camera.matrixWorldInverse.elements, at + 16)
    this.v.setFromMatrixPosition(camera.matrixWorld)
    q.set([this.v.x, this.v.y, this.v.z, 1, w, h], at + 32)
    this.orders.put(VIEW, x, y, w, h, at * 4, +front)
    const { solid, clear } = this.lists
    solid.length = clear.length = this.lights.length = 0
    this.gather(scene)
    // lamps and fog of three.js, for everything that wears one of its own materials
    shine(this.lights, (scene as THREE.Scene).fog)
    solid.sort((a, b) => a.order - b.order || a.z - b.z)
    clear.sort((a, b) => a.order - b.order || b.z - a.z)
    for (const e of solid) this.thing(e)
    for (const e of clear) this.thing(e)
  }
  /** Shows everything in a scene to the graphics card, also what is hidden or out of sight, so it knows it before it is needed. */
  warm(scene: THREE.Object3D, camera: THREE.PerspectiveCamera) {
    this.begin()
    scene.updateMatrixWorld(true)
    this.view(new THREE.Object3D(), { camera, x: 0, y: 0, w: 8, h: 8 }, false)
    scene.traverse((o) => {
      const thing = o as Thing
      if (!(o as THREE.Mesh).isMesh && !(o as THREE.Points).isPoints) return
      const material = twin(thing)
      this.thing({ thing, material, order: 0, z: 0 }, 1)
    })
    this.end(0, 0, 0)
  }
  private begin() {
    this.orders.n = this.values.n = 0
    this.looks.clear()
  }
  private end(r: number, g: number, b: number) {
    native.draw(
      this.orders.list.subarray(0, this.orders.n),
      bytesOf(this.values.list.subarray(0, this.values.n)),
      r,
      g,
      b,
    )
  }
  /** What the last picture was made of, for the debug tools. */
  readonly drawn = { calls: 0, triangles: 0 }
  private count = 0
  paint(jobs: Job[], back: THREE.Color) {
    this.begin()
    this.count++
    this.drawn.calls = this.drawn.triangles = 0
    // the soft light goes over the world that fills the window, and over nothing that comes after it
    const lit = jobs.findIndex((j) => 'soft' in j && j.soft)
    if (lit >= 0) {
      const { glow, edge, scale } = (jobs[lit] as { soft: NonNullable<Soft> }).soft
      this.orders.put(GLOW, ...[glow, edge, scale].map((n) => Math.round(n * 1000)))
    }
    jobs.forEach((j, i) => {
      if ('menu' in j) this.orders.put(MENU, j.menu)
      else {
        this.dark = j.dark
        settle(j.scene, this.count)
        this.view(j.scene, j.view, j.front)
      }
      if (i === lit) this.orders.put(CUT)
    })
    this.end(back.r, back.g, back.b)
  }
}
/** Numbers for the corners of a shape, or for its copies. */
const lane = (thing: Thing, name: string) =>
  (thing.geometry.attributes[name] ??
    (name === 'instanceColor' ? (thing as THREE.InstancedMesh).instanceColor : undefined)) as
    THREE.BufferAttribute | undefined
/** The same shape without any colour. */
const dark = (f: string) =>
  f.replace(/void\s+main\s*\(\s*\)/, 'void coloured()') +
  '\nvoid main() { coloured(); gl_FragColor.rgb = vec3(0.0); }'
