/** The materials of three.js, drawn with one small shader that our own engine and a browser both understand: so a scene looks the same in the
    Studio, in the browser and in the finished game. The shader is in kit/shader.ts. Whoever writes a ShaderMaterial keeps it. */
import * as THREE from 'three'
import { bonesOf, turn } from './bones'
import { LIGHT, small } from './light'
import { mirrorOf } from './mirror'
import { distances, fragment, type Kind, vertex } from './shader'
import { surfaceOf } from './surface'

export type Thing = THREE.Mesh | THREE.Points | THREE.Sprite | THREE.Line
/** What is drawn right now: what a light sees needs no light of its own, and a mirror never shows itself. */
export type Now = {
  env: THREE.Texture | null
  shade: boolean
  mirrors: ReadonlySet<object> | null
  far: boolean
}
type Any = THREE.Material &
  Omit<
    Partial<THREE.MeshPhysicalMaterial & THREE.PointsMaterial & THREE.SpriteMaterial>,
    keyof THREE.Material
  > & {
    shininess?: number
    isMeshBasicMaterial?: boolean
    isMeshToonMaterial?: boolean
    isMeshNormalMaterial?: boolean
    isShaderMaterial?: boolean
    isShadowMaterial?: boolean
  }
/** By what they make use of, as one number, and by whose they are. */
const twins = new WeakMap<object, Map<number, THREE.ShaderMaterial>>(),
  /** Those that follow their material already in this picture. */
  followed = new WeakMap<THREE.ShaderMaterial, { at: number; now: Now }>()
/** Somebody wears a ready-made material. Without that nobody asks for the light of a scene. */
export const worn = { any: false }

function make(k: Kind, far: boolean) {
  worn.any = true
  const none = { value: null },
    own = {
      uColor: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color(0, 0, 0) },
      ...{ uAlpha: { value: 1 }, uCut: { value: 0 }, uRough: { value: 1 }, uMetal: { value: 0 } },
      ...{ uSteps: { value: 0 }, uSize: { value: 1 }, uMapAt: { value: new THREE.Vector4(0, 0, 1, 1) } },
      /** How it is turned: cosine, sine, and its middle. */ uTurn: { value: new THREE.Vector4(1, 0, 0, 0) },
      /** Whether the film lies over it, and how strong its pictures are: corners, roughness, metal. */ uDepth:
        {
          value: new THREE.Vector4(),
        },
      ...(k.map && { uMap: { ...none } }),
      ...(k.normals && { uNormalMap: { ...none }, uBump: { value: new THREE.Vector2(1, 1) } }),
      ...(k.rough && { uRoughMap: { ...none } }),
      ...(k.glow && { uGlowMap: { ...none } }),
      ...(k.ao && { uAoMap: { ...none } }),
      ...(k.bones && { uBones: { ...none } }),
      ...(k.soft && { uSoft: { ...none } }),
      ...(k.rim && { uRim: { ...none } }),
      ...(k.mirror && { uMirror: { ...none }, uMirrorTo: { ...none }, uMirrorHow: { ...none } }),
    },
    shared: Record<string, unknown> = { ...LIGHT }
  // surroundings of its own, if the material has them
  if (k.env) Object.assign(shared, { uEnv: { ...none }, uEnvHow: { value: new THREE.Vector2() } })
  return new THREE.ShaderMaterial({
    vertexShader: vertex(k),
    fragmentShader: far ? distances(fragment(k)) : fragment(k),
    uniforms: { ...(shared as typeof LIGHT), ...own },
    vertexColors: k.corners,
  })
}
const has = (thing: Thing, name: string) => !!(thing.geometry as THREE.BufferGeometry).attributes[name]
function kindOf(thing: Thing, m: Any, now: Now): Kind {
  const points = (thing as THREE.Points).isPoints === true,
    sprite = (thing as THREE.Sprite).isSprite === true,
    line = (thing as THREE.Line).isLine === true,
    only = !!m.isShadowMaterial && now.shade,
    lit = !m.isMeshBasicMaterial && !m.isShadowMaterial && !points && !sprite && !line && !now.far,
    drawn = has(thing, 'uv') || points
  return {
    ...{ points, sprite, lit, only, map: !!m.map && drawn },
    flat: !!m.flatShading || (lit && !has(thing, 'normal')),
    corners: m.vertexColors && has(thing, 'color'),
    copies: !!(thing as THREE.InstancedMesh).instanceColor,
    bones: (thing as THREE.SkinnedMesh).isSkinnedMesh
      ? (thing as THREE.SkinnedMesh).skeleton.bones.length
      : 0,
    normals: lit && drawn && !!m.normalMap,
    rough: lit && drawn && !!(m.roughnessMap ?? m.metalnessMap),
    glow: !now.far && drawn && !!m.emissiveMap,
    ao: lit && drawn && !!m.aoMap,
    env: lit && !!(m.envMap ?? now.env) && !m.isMeshToonMaterial,
    shade: only || (lit && now.shade && thing.receiveShadow),
    mirror: lit && !!now.mirrors?.has(thing),
    soft: lit && !!surfaceOf(m)?.soft,
    rim: lit && !!surfaceOf(m)?.rim,
  }
}
/** All of it in 32 bits, because this is asked for every thing in every picture. */
const keyOf = (k: Kind, far: boolean) =>
  k.bones * 262144 +
  (+k.map |
    (+k.corners << 1) |
    (+k.copies << 2) |
    (+k.lit << 3) |
    (+k.flat << 4) |
    (+k.points << 5) |
    (+k.sprite << 6) |
    (+k.normals << 7) |
    (+k.rough << 8) |
    (+k.glow << 9) |
    (+k.ao << 10) |
    (+k.env << 11) |
    (+k.shade << 12) |
    (+k.mirror << 13) |
    (+k.only << 14) |
    (+far << 15) |
    (+k.soft << 16) |
    (+k.rim << 17))
/** How it lands on the picture, which may change while the game runs: something that begins to fade away. */
const stateOf = (m: Any) =>
  +m.transparent | (+m.depthTest << 1) | (+m.depthWrite << 2) | (m.side << 3) | ((m.blending & 7) << 5)
const USUAL: Now = { env: null, shade: false, mirrors: null, far: false }
/** The one that is really drawn for this thing: its own when that is a ShaderMaterial, otherwise a twin that follows it. */
export function twin(thing: Thing, now: Now = USUAL, i = 0): THREE.ShaderMaterial {
  const m = (Array.isArray(thing.material) ? thing.material[i] : thing.material) as Any
  if (m.isShaderMaterial)
    return now.far ? farther(m as unknown as THREE.ShaderMaterial) : (m as unknown as THREE.ShaderMaterial)
  const k = kindOf(thing, m, now),
    // bones, the middle of a sprite and what a mirror shows belong to the thing, everything else to the material
    whose = k.bones || k.mirror || k.sprite ? thing : m
  let own = twins.get(whose)
  if (!own) twins.set(whose, (own = new Map()))
  const name = keyOf(k, now.far) + stateOf(m) * 2 ** 27 + (whose === m ? 0 : m.id * 2 ** 35)
  let t = own.get(name)
  if (!t) own.set(name, (t = make(k, now.far)))
  // many things wear the same one: once in a picture is enough
  const last = followed.get(t)
  if (now === USUAL || !last || last.at !== turn.now || last.now !== now || whose !== m) {
    follow(t, m, k, now)
    if (last) Object.assign(last, { at: turn.now, now })
    else followed.set(t, { at: turn.now, now })
  }
  if (k.bones) t.uniforms.uBones.value = bonesOf(thing as THREE.SkinnedMesh)
  if (k.sprite) {
    const { x, y } = (thing as THREE.Sprite).center
    t.uniforms.uTurn.value.set(Math.cos(m.rotation ?? 0), Math.sin(m.rotation ?? 0), x - 0.5, y - 0.5)
  }
  if (k.mirror) {
    const { texture, to, how } = mirrorOf(thing)!
    Object.assign(t.uniforms, {
      uMirror: { value: texture },
      uMirrorTo: { value: to },
      uMirrorHow: { value: how },
    })
  }
  return t
}
/** A shader somebody wrote, seen by a light: the same corners and the same holes. */
function farther(m: THREE.ShaderMaterial) {
  let own = twins.get(m)
  if (!own) twins.set(m, (own = new Map()))
  let t = own.get(0)
  if (!t) {
    const { vertexShader, uniforms, defines, side } = m
    t = new THREE.ShaderMaterial({ vertexShader, fragmentShader: distances(m.fragmentShader), defines, side })
    t.uniforms = uniforms
    own.set(0, t)
  }
  return t
}
function follow(t: THREE.ShaderMaterial, m: Any, k: Kind, now: Now) {
  const u = t.uniforms
  if (m.color) u.uColor.value.copy(m.color)
  if (m.emissive) u.uGlow.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity ?? 1)
  // without any shadow there is nothing to see of it
  u.uAlpha.value = m.isShadowMaterial && !k.only ? 0 : m.transparent ? m.opacity : 1
  u.uCut.value = m.alphaTest || (m.transparent ? (now.far ? 0.5 : 0.002) : -1)
  u.uRough.value = m.roughness ?? (m.shininess ? Math.max(0.1, 1 - m.shininess / 120) : 1)
  u.uMetal.value = m.metalness ?? 0
  u.uSteps.value = m.isMeshToonMaterial ? 3 : 0
  if (k.points || k.sprite)
    u.uSize.value = (m.sizeAttenuation === false ? -1 : 1) * (k.sprite ? 1 : (m.size ?? 1))
  if (k.soft) u.uSoft.value = surfaceOf(m)!.soft
  if (k.rim) u.uRim.value = surfaceOf(m)!.rim
  pictures(u, m, k, now)
  t.transparent = m.transparent && !now.far
  t.blending = now.far ? THREE.NoBlending : m.blending
  t.depthTest = now.far || m.depthTest
  t.depthWrite = now.far || m.depthWrite
  t.side = now.far ? THREE.DoubleSide : m.side
  t.visible = m.visible
}
function pictures(u: THREE.ShaderMaterial['uniforms'], m: Any, k: Kind, now: Now) {
  const first = m.map ?? m.normalMap ?? m.roughnessMap ?? m.emissiveMap
  if (first) u.uMapAt.value.set(first.offset.x, first.offset.y, first.repeat.x, first.repeat.y)
  if (k.map) u.uMap.value = m.map
  if (k.normals) {
    u.uNormalMap.value = m.normalMap
    u.uBump.value.copy(m.normalScale)
  }
  if (k.rough) u.uRoughMap.value = m.roughnessMap ?? m.metalnessMap
  if (k.glow) u.uGlowMap.value = m.emissiveMap
  if (k.ao) u.uAoMap.value = m.aoMap
  u.uDepth.value.set(+(m.toneMapped !== false), m.aoMapIntensity ?? 1, +!!m.roughnessMap, +!!m.metalnessMap)
  if (!k.env) return
  const own = m.envMap ?? now.env!
  u.uEnv.value = own
  u.uEnvHow.value.set(small(own), (m.envMapIntensity ?? 1) * (m.envMap ? 1 : LIGHT.uEnvHow.value.y))
}
/** A drawn line around a shape: the same shape, a little larger, seen from inside. */
export function outline(mesh: THREE.Mesh, width = 0.02, color: THREE.ColorRepresentation = '#14161a') {
  const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uInk: { value: new THREE.Color(color) }, uWide: { value: width } },
      vertexShader: `uniform float uWide;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * uWide, 1.0);
}`,
      fragmentShader: `uniform vec3 uInk;
void main() {
  gl_FragColor = vec4(uInk, 1.0);
  #include <colorspace_fragment>
}`,
    }),
    line = new THREE.Mesh(mesh.geometry, m)
  line.name = 'outline'
  mesh.add(line)
  return mesh
}
