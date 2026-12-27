/** Walks over the scene and tells the engine what to draw. Takes the place of three.js' own renderer: the scene, its shapes and
    its shaders stay what they are. */
import * as THREE from 'three'
import { turn } from '../kit/bones'
import { shine } from '../kit/light'
import { type Now, twin } from '../kit/materials'
import { behind, MIRRORS, mirrorOf } from '../kit/mirror'
import { hang, type Shade, shadeOf } from '../kit/shade'
import { native } from './engine'
import { Looks } from './looks'
import { bytesOf, Orders, Values } from './numbers'
import { settle } from './settle'
import { Stock } from './stock'
import { lane, type Look, type Thing, Ways } from './ways'

/** One thing with one of its materials, and which corners wear it. */
type Entry = { thing: Thing; i: number; from: number; count: number; order: number; z: number }
type Found = { solid: Entry[]; clear: Entry[]; lights: THREE.Light[]; mirrors: THREE.Mesh[] }
export type View = { camera: THREE.PerspectiveCamera; x: number; y: number; w: number; h: number }
/** Part of the menus, or a world seen through a window. `dark` = only its shape can be seen. */
type Soft = { glow: number; edge: number; scale: number } | null
export type Job =
  { menu: number } | { scene: THREE.Scene; view: View; front: boolean; dark: boolean; soft: Soft }

const VIEW = 0,
  DRAW = 1,
  MENU = 2,
  GLOW = 3,
  CUT = 4,
  SHEET = 5,
  MORE = 6
const PLAIN: Now = { env: null, shade: false, mirrors: null, far: false },
  FAR: Now = { ...PLAIN, far: true },
  nobody = (): Found => ({ solid: [], clear: [], lights: [], mirrors: [] })
const drawable = (o: THREE.Object3D) => {
  const t = o as THREE.Mesh & { isPoints?: true; isSprite?: true; isLine?: true }
  return t.isMesh || t.isPoints || t.isSprite || t.isLine
}

export class Painter {
  private stock = new Stock()
  private ways = new Ways(this.stock.next)
  private orders = new Orders()
  /** What has to be drawn before the picture itself: shadows and mirrors. */
  private before = new Orders()
  private values = new Values()
  private looks = new Looks(this.values, this.stock.next)
  private cone = new THREE.Frustum()
  private m = new THREE.Matrix4()
  private v = new THREE.Vector3()
  private to = this.orders
  private look: Look = 'whole'
  private main = nobody()
  private side = nobody()

  private gather(o: THREE.Object3D, f: Found, only?: (t: Thing) => boolean) {
    if (!o.visible) return
    if (drawable(o)) this.note(o as Thing, f, only)
    if ((o as THREE.Light).isLight) f.lights.push(o as THREE.Light)
    for (const c of o.children) this.gather(c, f, only)
  }
  private note(thing: Thing, f: Found, only?: (t: Thing) => boolean) {
    if (only && !only(thing)) return
    const { material } = thing
    if (thing.frustumCulled) {
      const seen = (thing as THREE.Sprite).isSprite
        ? this.cone.intersectsSprite(thing as THREE.Sprite)
        : this.cone.intersectsObject(thing)
      if (!seen) return
    }
    if (mirrorOf(thing)) f.mirrors.push(thing as THREE.Mesh)
    const z = this.v.setFromMatrixPosition(thing.matrixWorld).applyMatrix4(this.m).z,
      put = (m: THREE.Material, i: number, from: number, count: number) => {
        if (m?.visible)
          (m.transparent ? f.clear : f.solid).push({ thing, i, from, count, order: thing.renderOrder, z })
      }
    if (!Array.isArray(material)) put(material, 0, 0, Infinity)
    else
      for (const g of (thing.geometry as THREE.BufferGeometry).groups)
        put(material[g.materialIndex ?? 0], g.materialIndex ?? 0, g.start, g.count)
  }
  private thing({ thing, i, from, count: many }: Entry, now: Now, least = 0) {
    const g = thing.geometry as THREE.InstancedBufferGeometry,
      material = twin(thing, now, i),
      p = this.ways.of(material, thing, thing.matrixWorld.determinant() < 0, this.look)
    if (!p) return
    const points = thing instanceof THREE.Points,
      ring = thing instanceof THREE.LineLoop ? this.stock.ring(g) : g.index,
      copies = Math.max(
        least,
        thing instanceof THREE.InstancedMesh
          ? thing.count
          : g.isInstancedBufferGeometry
            ? g.instanceCount
            : 1,
      ),
      all = ring ? ring.count : g.attributes.position.count,
      first = Math.max(from, g.drawRange.start),
      count = Math.min(all, from + many, g.drawRange.start + g.drawRange.count) - first
    if (!copies || count <= 0) return
    const at = this.values.room(16),
      { to: orders, stock } = this
    this.values.list.set(thing.matrixWorld.elements, at)
    // as three.js does it: a thing may set the values of its material just before it is drawn
    thing.onBeforeRender(null!, null!, null!, g, material, null!)
    const look = this.looks.of(material, p),
      pictures = p.shader.pictures.map((n) => stock.picture(material.uniforms[n]?.value as THREE.Texture))
    thing.onAfterRender(null!, null!, null!, g, material, null!)
    if (pictures.length > 1) orders.put(MORE, pictures.length - 1, ...pictures.slice(1))
    orders.put(DRAW, p.id, pictures[0] ?? 0, look, at * 4, p.shader.inputs.length)
    for (const q of p.shader.inputs)
      orders.put(
        stock.buffer(
          q.type === 'mat4' ? (thing as THREE.InstancedMesh).instanceMatrix : lane(thing, q.name)!,
        ),
      )
    this.drawn.calls++
    this.drawn.triangles += (points ? 2 * count : count / 3) * (copies === Infinity ? 1 : copies)
    if (points) orders.put(0, 0, 6, count)
    else orders.put(ring ? stock.buffer(ring, true) : 0, first, count, copies === Infinity ? 1 : copies)
  }
  /** Tells the engine from where it is seen. */
  private stand(camera: THREE.Camera, x: number, y: number, w: number, h: number, front: boolean) {
    const at = this.values.room(40),
      q = this.values.list
    q.set(camera.projectionMatrix.elements, at)
    q.set(camera.matrixWorldInverse.elements, at + 16)
    this.v.setFromMatrixPosition(camera.matrixWorld)
    q.set([this.v.x, this.v.y, this.v.z, 1, w, h], at + 32)
    this.to.put(VIEW, x, y, w, h, at * 4, +front)
    this.aim(camera)
  }
  private aim(camera: THREE.Camera) {
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.cone.setFromProjectionMatrix(this.m)
  }
  private search(scene: THREE.Object3D, f: Found, only?: (t: Thing) => boolean) {
    f.solid.length = f.clear.length = f.lights.length = f.mirrors.length = 0
    this.gather(scene, f, only)
    f.solid.sort((a, b) => a.order - b.order || a.z - b.z)
    f.clear.sort((a, b) => a.order - b.order || b.z - a.z)
    return f
  }
  private all(f: Found, now: Now) {
    for (const e of f.solid) this.thing(e, now)
    for (const e of f.clear) this.thing(e, now)
  }
  /** Lets something be drawn onto a picture of its own, before everything else. */
  private apart(t: THREE.Texture, w: number, h: number, back: THREE.Color | null, then: () => void) {
    const { to, look } = this,
      id = this.stock.sheet(t),
      c = back ? [back.r, back.g, back.b].map((n) => Math.round(Math.max(0, n) * 1000)) : [1000, 1000, 1000]
    this.to = this.before
    this.to.put(SHEET, id, w, h, +!!back, ...c)
    then()
    this.to.put(CUT)
    Object.assign(this, { to, look })
  }
  private shadows(scene: THREE.Object3D, { texture, wide, high, casts }: Shade) {
    this.apart(texture, wide, high, null, () => {
      this.look = 'far'
      for (const { camera, at } of casts) {
        this.stand(camera, ...at, false)
        this.all(
          this.search(scene, this.side, (t) => t.castShadow),
          FAR,
        )
      }
    })
  }
  private mirrored(scene: THREE.Scene, m: THREE.Mesh, view: View, now: Now) {
    const q = mirrorOf(m)!,
      from = behind(m, view.camera, true, native.now() / 1000),
      [w, h] = [view.w, view.h].map((n) => Math.max(1, Math.round(n * q.size))),
      back = new THREE.Color(0, 0, 0)
    if (!from) return false
    if (scene.background instanceof THREE.Color) back.copy(scene.background).convertLinearToSRGB()
    this.apart(q.texture, w, h, back, () => {
      this.stand(from, 0, 0, w, h, false)
      this.all(
        this.search(scene, this.side, (t) => !mirrorOf(t) && !q.without(t)),
        now,
      )
    })
    return true
  }
  /** One look at the scene, on a part of the picture. */
  private view(scene: THREE.Object3D, view: View, front: boolean) {
    const { camera, x, y, w, h } = view,
      world = scene as THREE.Scene
    camera.updateMatrixWorld()
    this.stand(camera, x, y, w, h, front)
    const f = this.search(scene, this.main),
      shade = this.look === 'whole' ? shadeOf(scene, f.lights) : null
    if (shade) this.shadows(scene, shade)
    // every scene has lights of its own
    this.looks.fresh()
    shine(
      f.lights,
      world,
      shade?.casts.map((c) => c.light),
    )
    hang(shade, true)
    const now: Now = { env: world.environment ?? null, shade: !!shade, mirrors: null, far: false },
      mirrors = f.mirrors.slice(0, MIRRORS).filter((m) => this.mirrored(world, m, view, now))
    this.all(f, mirrors.length ? { ...now, mirrors: new Set(mirrors) } : now)
  }
  /** Shows everything in a scene to the graphics card, also what is hidden or out of sight, so it knows it before it is needed. */
  warm(scene: THREE.Object3D, camera: THREE.PerspectiveCamera) {
    this.begin()
    scene.updateMatrixWorld(true)
    this.view(new THREE.Object3D(), { camera, x: 0, y: 0, w: 8, h: 8 }, false)
    const lights: THREE.Light[] = []
    scene.traverse((o) => void ((o as THREE.Light).isLight && lights.push(o as THREE.Light)))
    const { environment = null } = scene as THREE.Scene,
      shade = shadeOf(scene, lights),
      now: Now = { ...PLAIN, env: environment, shade: !!shade },
      show = (o: THREE.Object3D, how: Now) => {
        const thing = o as Thing,
          count = Array.isArray(thing.material) ? thing.material.length : 1
        for (let i = 0; i < count; i++)
          this.thing({ thing, i, from: 0, count: Infinity, order: 0, z: 0 }, how, 1)
      }
    scene.traverse((o) => void (drawable(o) && show(o, now)))
    if (shade) {
      this.apart(shade.texture, shade.wide, shade.high, null, () => {
        this.look = 'far'
        this.stand(camera, 0, 0, 8, 8, false)
        scene.traverse((o) => void (drawable(o) && o.castShadow && show(o, FAR)))
      })
    }
    this.end(0, 0, 0)
  }
  private begin() {
    this.orders.n = this.before.n = this.values.n = 0
    this.looks.fresh()
    turn.now++
  }
  private end(r: number, g: number, b: number) {
    const { before, orders, values } = this
    if (before.n) orders.behind(before)
    native.draw(orders.list.subarray(0, orders.n), bytesOf(values.list.subarray(0, values.n)), r, g, b)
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
        this.look = j.dark ? 'dark' : 'whole'
        settle(j.scene, this.count)
        this.view(j.scene, j.view, j.front)
      }
      if (i === lit) this.orders.put(CUT)
    })
    this.look = 'whole'
    this.end(back.r, back.g, back.b)
  }
}
