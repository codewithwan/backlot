/** For a browser: draws a scene as our own engine does. Everything wears its twin while a picture is taken, and its own material before and after. */
import * as THREE from 'three'
import { turn } from './bones'
import { shown } from './glow'
import { shine } from './light'
import { type Now, type Thing, twin } from './materials'
import { behind, MIRRORS, mirrorOf } from './mirror'
import { hang, type Shade, shadeOf } from './shade'

type Draw = (scene: THREE.Object3D, camera: THREE.Camera) => void
type Found = { lights: THREE.Light[]; things: Thing[]; mirrors: THREE.Mesh[] }
const WHITE = new THREE.Color(1, 1, 1)

function find(scene: THREE.Object3D): Found {
  const f: Found = { lights: [], things: [], mirrors: [] }
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight) f.lights.push(o as THREE.Light)
    const t = o as Thing & { isMesh?: true; isPoints?: true; isSprite?: true; isLine?: true }
    if (!t.isMesh && !t.isPoints && !t.isSprite && !t.isLine) return
    f.things.push(t)
    if (mirrorOf(t)) f.mirrors.push(t as THREE.Mesh)
  })
  return f
}
/** Dresses all of them, lets something happen, and gives everybody their own material back. */
function dressed(things: Thing[], now: Now, then: () => void) {
  const was: [Thing, THREE.Material | THREE.Material[]][] = []
  for (const t of things) {
    const own = t.material as THREE.Material | THREE.Material[]
    was.push([t, own])
    ;(t as { material: unknown }).material = Array.isArray(own)
      ? own.map((_, i) => twin(t, now, i))
      : twin(t, now)
  }
  try {
    then()
  } finally {
    for (const [t, m] of was) (t as { material: unknown }).material = m
  }
}
/** Hides some things without hiding what hangs on them. */
function without(things: Thing[], then: () => void) {
  const was = things.map((t) => t.layers.mask)
  for (const t of things) t.layers.mask = 0
  then()
  things.forEach((t, i) => (t.layers.mask = was[i]))
}
class Easel {
  private real: Draw
  private began = performance.now()
  private sheets = new Map<THREE.Texture, THREE.WebGLRenderTarget>()
  private size = new THREE.Vector2()
  constructor(private gl: THREE.WebGLRenderer) {
    this.real = gl.render.bind(gl) as Draw
  }
  /** A picture of its own under the name the materials know. */
  private sheet(name: THREE.Texture, w: number, h: number, exact: boolean) {
    let t = this.sheets.get(name)
    if (!t) {
      const how: THREE.RenderTargetOptions = exact
        ? { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }
        : { type: THREE.HalfFloatType, samples: 4 }
      t = new THREE.WebGLRenderTarget(w, h, how)
      this.sheets.set(name, exact ? t : shown(t))
    }
    if (t.width !== w || t.height !== h) t.setSize(w, h)
    return t
  }
  private shadows(scene: THREE.Scene, things: Thing[], shade: Shade): Shade {
    const { gl } = this,
      to = this.sheet(shade.texture, shade.wide, shade.high, true),
      { background } = scene,
      clear = gl.getClearColor(new THREE.Color()),
      alpha = gl.getClearAlpha(),
      far: Now = { env: null, shade: false, mirrors: null, far: true },
      [on, off] = [true, false].map((c) => things.filter((t) => t.castShadow === c))
    scene.background = null
    gl.setClearColor(WHITE, 1)
    to.scissorTest = true
    without(off, () =>
      dressed(on, far, () => {
        for (const { camera, at } of shade.casts) {
          to.viewport.set(...at)
          to.scissor.set(...at)
          gl.setRenderTarget(to)
          this.real(scene, camera)
        }
      }),
    )
    gl.setClearColor(clear, alpha)
    scene.background = background
    return { ...shade, texture: to.texture }
  }
  /** Draws what each mirror shows, and lets it read that. Gives back how to undo it. */
  private mirrors(scene: THREE.Scene, camera: THREE.PerspectiveCamera, { things, mirrors }: Found, now: Now) {
    const { gl, size } = this,
      own = new Map<THREE.Mesh, THREE.Texture>(),
      secs = (performance.now() - this.began) / 1000
    gl.getDrawingBufferSize(size)
    for (const m of camera.isPerspectiveCamera ? mirrors.slice(0, MIRRORS) : []) {
      const q = mirrorOf(m)!,
        from = behind(m, camera, false, secs),
        [w, h] = [size.x, size.y].map((n) => Math.max(1, Math.round(n * q.size)))
      if (!from) continue
      const to = this.sheet(q.texture, w, h, false)
      gl.setRenderTarget(to)
      without([...mirrors, ...things.filter(q.without)], () =>
        dressed(things, now, () => this.real(scene, from)),
      )
      own.set(m, to.texture)
    }
    const names = [...own].map(([m, t]) => {
      const q = mirrorOf(m)!,
        was = q.texture
      q.texture = t
      return () => (q.texture = was)
    })
    return { set: own.size ? new Set(own.keys()) : null, back: () => names.forEach((f) => f()) }
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    turn.now++
    scene.updateMatrixWorld()
    if (!camera.parent) camera.updateMatrixWorld()
    const { gl } = this,
      found = find(scene),
      shade = shadeOf(scene, found.lights),
      target = gl.getRenderTarget(),
      now: Now = { env: scene.environment ?? null, shade: !!shade, mirrors: null, far: false },
      seen = shade && this.shadows(scene, found.things, shade)
    shine(
      found.lights,
      scene,
      shade?.casts.map((c) => c.light),
    )
    hang(seen, false)
    const { set, back } = this.mirrors(scene, camera, found, now),
      { environment } = scene
    gl.setRenderTarget(target)
    // the twins see the surroundings by themselves
    scene.environment = null
    try {
      dressed(found.things, { ...now, mirrors: set }, () => this.real(scene, camera))
    } finally {
      scene.environment = environment
      back()
    }
  }
  dispose() {
    for (const t of this.sheets.values()) t.dispose()
  }
}
export function alike(gl: THREE.WebGLRenderer) {
  const easel = new Easel(gl),
    drop = gl.dispose.bind(gl)
  gl.render = (s, c) => easel.render(s as THREE.Scene, c as THREE.PerspectiveCamera)
  gl.dispose = () => {
    easel.dispose()
    drop()
  }
  return gl
}
