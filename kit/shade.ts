/** Shadows, in the words of three.js: `light.castShadow`, `mesh.castShadow`, `mesh.receiveShadow`, `light.shadow.camera` and `mapSize`. Here is
    worked out from where each light looks and which part of the picture is its own; drawing it is the job of kit/alike.ts and native/painter.ts. */
import * as THREE from 'three'
import { type Casting, LIGHT, SHADES } from './light'

/** A light, the camera it looks through, and its part of the picture in points. */
export type Cast = { light: Casting; camera: THREE.Camera; at: [number, number, number, number] }
export type Shade = { texture: THREE.Texture; wide: number; high: number; casts: Cast[] }
/** What three.js begins with is too coarse to look at: it counts as "not said". */
const LEAST = 512,
  USUAL = 2048
const scenes = new WeakMap<THREE.Object3D, THREE.Texture>()

export const casts = (o: THREE.Object3D) =>
  ((o as THREE.DirectionalLight).isDirectionalLight || (o as THREE.SpotLight).isSpotLight) &&
  o.castShadow &&
  (o as THREE.Light).intensity > 0
/** Null when no light of this scene throws one. Everything has to stand where it belongs already. */
export function shadeOf(scene: THREE.Object3D, lights: readonly THREE.Light[]): Shade | null {
  const list = lights.filter(casts).slice(0, SHADES) as Casting[]
  if (!list.length) return null
  let texture = scenes.get(scene)
  if (!texture) scenes.set(scene, (texture = new THREE.Texture()))
  const size = Math.max(...list.map((l) => (l.shadow.mapSize.x === LEAST ? USUAL : l.shadow.mapSize.x))),
    wide = size * Math.min(2, list.length),
    high = size * (list.length > 2 ? 2 : 1)
  return {
    ...{ texture, wide, high },
    casts: list.map((light, i) => {
      if (!light.target.parent) light.target.updateMatrixWorld()
      const { camera } = light.shadow
      if (camera instanceof THREE.OrthographicCamera) camera.updateProjectionMatrix()
      light.shadow.updateMatrices(light as never)
      return { light, camera, at: [(i % 2) * size, i > 1 ? size : 0, size, size] }
    }),
  }
}
/** Tells the materials about it. `down` = the rows of a picture count from above, as in our own engine. */
export function hang(shade: Shade | null, down: boolean) {
  const { uShade, uShadeWide, uShadeTo, uShadeIn, uShadeHow } = LIGHT
  uShade.value = shade?.texture ?? null
  if (!shade) return
  const { wide, high } = shade
  uShadeWide.value.set(wide, high)
  shade.casts.forEach(({ light, at: [x, y, w, h] }, i) => {
    const e = light.shadow.matrix.elements,
      { bias, normalBias, radius, intensity = 1 } = light.shadow,
      spot = light instanceof THREE.SpotLight,
      c = light.shadow.camera as THREE.OrthographicCamera,
      // how large one point of the picture is in the world; for a spot at a distance of one
      point = spot ? (2 * Math.tan(light.angle)) / w : (c.right - c.left) / c.zoom / w,
      near = spot ? 0.0002 : (point * 0.6) / (c.far - c.near)
    for (let k = 0; k < 4; k++) uShadeTo.value[i * 4 + k].fromArray(e, k * 4)
    uShadeIn.value[i].set(x / wide, (down ? y + h : y) / high, w / wide, (down ? -h : h) / high)
    uShadeHow.value[i].set(
      point * 1.6 + normalBias,
      Math.max(0, near - bias),
      (spot ? -1 : 1) * Math.max(1e-4, intensity),
      Math.min(3, Math.max(0.5, radius)),
    )
  })
}
/** Everything in this object throws a shadow, and shadows fall on it. Glassy and glowing things may stay out: set `castShadow` of those back. */
export function shadows<T extends THREE.Object3D>(o: T, { cast = true, receive = true } = {}) {
  o.traverse((t) => {
    if (!(t as THREE.Mesh).isMesh) return
    t.castShadow = cast
    t.receiveShadow = receive
  })
  return o
}
/** A sun with a shadow that stays sharp however large the world is: it is only drawn around one place, such as the player.
    Call `follow` in every step. */
export class Sun extends THREE.DirectionalLight {
  private from = new THREE.Vector3()
  private aside = new THREE.Vector3()
  private above = new THREE.Vector3()
  constructor({
    color = '#fff1d6' as THREE.ColorRepresentation,
    strength = 3,
    from = [6, 10, 5] as readonly [number, number, number],
    /** How far around the place shadows reach. */ around = 18,
    size = USUAL,
  } = {}) {
    super(color, strength)
    this.castShadow = true
    this.from.fromArray(from).normalize()
    this.shadow.mapSize.set(size, size)
    this.reach(around)
    this.follow(new THREE.Vector3())
  }
  /** How far around the place shadows reach. The nearer, the sharper. */
  reach(around: number) {
    Object.assign(this.shadow.camera, {
      ...{ left: -around, right: around, top: around, bottom: -around },
      ...{ near: around * 0.05, far: around * 8 },
    })
  }
  /** Moves on by whole points of the picture, so that the edges of shadows do not crawl. */
  follow(p: THREE.Vector3) {
    const { camera, mapSize } = this.shadow,
      point = (camera.right - camera.left) / mapSize.x,
      { from, aside: right, above: up, target } = this
    right.set(0, 1, 0).cross(from).normalize()
    if (right.lengthSq() < 0.5) right.set(1, 0, 0)
    up.copy(from).cross(right)
    const [x, y] = [right, up].map((v) => {
      const d = p.dot(v)
      return Math.round(d / point) * point - d
    })
    target.position.copy(p).addScaledVector(right, x).addScaledVector(up, y)
    target.updateMatrixWorld()
    this.position.copy(target.position).addScaledVector(from, camera.right * 4)
  }
}
