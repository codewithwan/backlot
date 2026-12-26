/** The materials of three.js, drawn with one small shader that our own engine and a browser both understand: so a scene looks the same in the
    Studio, in the browser and in the finished game. Colour, picture, corner colours, roughness, metal, glow, steps like a cartoon, up to three
    suns and six lamps, light of the sky, fog. No shadows and no reflections: see docs/GAMES.md. Whoever writes a ShaderMaterial keeps it. */
import * as THREE from 'three'

type Thing = THREE.Mesh | THREE.Points
const SUNS = 3,
  LAMPS = 6
const list = (n: number) => Array.from({ length: n }, () => new THREE.Vector3())
/** Shared by everything: set once for every look at a scene. */
const LIGHT = {
  uAir: { value: new THREE.Color(0, 0, 0) },
  uSky: { value: new THREE.Color(0, 0, 0) },
  uGround: { value: new THREE.Color(0, 0, 0) },
  uSunTo: { value: list(SUNS) },
  uSunOf: { value: list(SUNS) },
  uLampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) },
  uLampOf: { value: list(LAMPS) },
  uFog: { value: new THREE.Color() },
  uFar: { value: new THREE.Vector3() },
}
const at = new THREE.Vector3(),
  to = new THREE.Vector3()

/** Takes the lights of a scene over. */
export function shine(lights: readonly THREE.Light[], fog: THREE.Fog | THREE.FogExp2 | null = null) {
  if (!twins.used) return
  const { uAir, uSky, uGround, uSunTo, uSunOf, uLampAt, uLampOf, uFog, uFar } = LIGHT
  for (const u of [uAir, uSky, uGround]) u.value.setRGB(0, 0, 0)
  for (const u of [uSunOf, uLampOf]) for (const v of u.value) v.set(0, 0, 0)
  let suns = 0,
    lamps = 0
  for (const l of lights) {
    const { r, g, b } = l.color,
      k = l.intensity
    if (l instanceof THREE.HemisphereLight) {
      uSky.value.add(new THREE.Color(r * k, g * k, b * k))
      uGround.value.add(l.groundColor.clone().multiplyScalar(k))
    } else if (l instanceof THREE.DirectionalLight && suns < SUNS) {
      at.setFromMatrixPosition(l.matrixWorld)
      uSunTo.value[suns].copy(at.sub(to.setFromMatrixPosition(l.target.matrixWorld)).normalize())
      uSunOf.value[suns++].set(r * k, g * k, b * k)
    } else if (l instanceof THREE.PointLight && lamps < LAMPS) {
      at.setFromMatrixPosition(l.matrixWorld)
      uLampAt.value[lamps].set(at.x, at.y, at.z, l.distance || 1e4)
      uLampOf.value[lamps++].set(r * k, g * k, b * k)
    } else if (l instanceof THREE.AmbientLight) uAir.value.add(new THREE.Color(r * k, g * k, b * k))
  }
  uFar.value.set(0, 0, 0)
  if (fog) {
    uFog.value.copy(fog.color)
    if (fog instanceof THREE.FogExp2) uFar.value.set(0, 0, fog.density)
    else uFar.value.set(fog.near, fog.far, 0)
  }
}

type Kind = { map: boolean; corners: boolean; copies: boolean; lit: boolean; flat: boolean; points: boolean }
/** Only what is used stands in the text: the engine asks a shape for everything a shader names. */
const vertex = (k: Kind) => `
uniform float uSize;
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec3 vTint;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vec4 p = m * vec4(position, 1.0);
  vAt = p.xyz;
  vNormal = ${k.points || !k.lit || k.flat ? 'vec3(0.0, 1.0, 0.0)' : 'mat3(m) * normal'};
  vUv = ${k.map && !k.points ? 'uv' : 'vec2(0.0)'};
  vTint = vec3(1.0)${k.corners ? ' * color.rgb' : ''}${k.copies ? ' * instanceColor' : ''};
  vec4 q = viewMatrix * p;
  gl_Position = projectionMatrix * q;
  ${k.points ? 'gl_PointSize = uSize < 0.0 ? -uSize : uSize * 400.0 / max(0.1, -q.z);' : ''}
}`
const LIT = `
  vec3 eye = normalize(cameraPosition - vAt);
  vec3 bare = c.rgb * (1.0 - uMetal * 0.7), gloss = mix(vec3(0.04), c.rgb, uMetal);
  float sharp = exp2(mix(9.0, 1.0, uRough)), shiny = (1.0 - uRough) * (1.0 - uRough);
  vec3 light = uAir + mix(uGround, uSky, n.y * 0.5 + 0.5), spark = light * gloss * shiny;
  for (int i = 0; i < ${SUNS}; i++) {
    float d = stepped(max(0.0, dot(n, uSunTo[i])));
    light += uSunOf[i] * d;
    spark += uSunOf[i] * gloss * shiny * 4.0 * pow(max(0.0, dot(n, normalize(uSunTo[i] + eye))), sharp) * step(0.001, d);
  }
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 way = uLampAt[i].xyz - vAt;
    float far = length(way), fall = clamp(1.0 - pow(far / uLampAt[i].w, 4.0), 0.0, 1.0);
    vec3 l = way / max(0.001, far);
    light += uLampOf[i] * stepped(max(0.0, dot(n, l))) * fall * fall / max(0.01, far * far);
  }
  c.rgb = bare * light / 3.14159 + spark / 3.14159;`
const fragment = (k: Kind) => `
uniform vec3 uColor; uniform vec3 uGlow; uniform float uAlpha; uniform float uCut; uniform float uRough; uniform float uMetal; uniform float uSteps;
uniform vec3 uAir; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSunTo[${SUNS}]; uniform vec3 uSunOf[${SUNS}];
uniform vec4 uLampAt[${LAMPS}]; uniform vec3 uLampOf[${LAMPS}]; uniform vec3 uFog; uniform vec3 uFar;
${k.map ? 'uniform sampler2D uMap;' : ''}
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec3 vTint;
float stepped(float d) { return uSteps > 0.5 ? floor(d * uSteps + 0.5) / uSteps : d; }
void main() {
  vec4 c = vec4(uColor * vTint, uAlpha);
  ${k.map ? `vec4 t = texture2D(uMap, ${k.points ? 'gl_PointCoord' : 'vUv'}); c *= vec4(pow(t.rgb, vec3(2.2)), t.a);` : ''}
  if (c.a <= uCut) discard;
  ${
    k.lit
      ? `vec3 n = normalize(${k.flat ? 'cross(dFdx(vAt), dFdy(vAt))' : 'vNormal'});\n  // a flat side is worked out from the picture, whose rows count the other way in our engine: it always looks at the eye
  ${k.flat ? 'if (dot(n, cameraPosition - vAt) < 0.0) n = -n;' : 'if (!gl_FrontFacing) n = -n;'}${LIT}`
      : ''
  }
  c.rgb += uGlow;
  float away = distance(cameraPosition, vAt), hid = uFar.z > 0.0 ? 1.0 - exp(-uFar.z * uFar.z * away * away) : uFar.y > 0.0 ? smoothstep(uFar.x, uFar.y, away) : 0.0;
  c.rgb = mix(c.rgb, uFog, hid);
  gl_FragColor = c;
  #include <colorspace_fragment>
}`

type Any = THREE.Material & {
  color?: THREE.Color
  emissive?: THREE.Color
  emissiveIntensity?: number
  map?: THREE.Texture | null
  roughness?: number
  metalness?: number
  shininess?: number
  size?: number
  sizeAttenuation?: boolean
  flatShading?: boolean
  isMeshBasicMaterial?: boolean
  isMeshToonMaterial?: boolean
}
const twins = { of: new WeakMap<THREE.Material, Map<string, THREE.ShaderMaterial>>(), used: false }

function make(k: Kind) {
  twins.used = true
  const own = {
    uColor: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color(0, 0, 0) },
    ...{ uAlpha: { value: 1 }, uCut: { value: 0 }, uRough: { value: 1 }, uMetal: { value: 0 } },
    ...{ uSteps: { value: 0 }, uSize: { value: 1 } },
    ...(k.map && { uMap: { value: null } }),
  }
  return new THREE.ShaderMaterial({
    vertexShader: vertex(k),
    fragmentShader: fragment(k),
    uniforms: { ...own, ...LIGHT },
    vertexColors: k.corners,
  })
}
/** The one that is really drawn for this thing: its own when that is a ShaderMaterial, otherwise a twin that follows it. */
export function twin(thing: Thing): THREE.ShaderMaterial {
  const m = (Array.isArray(thing.material) ? thing.material[0] : thing.material) as Any
  if ((m as unknown as THREE.ShaderMaterial).isShaderMaterial) return m as unknown as THREE.ShaderMaterial
  const points = (thing as THREE.Points).isPoints === true,
    lit = !m.isMeshBasicMaterial && !points,
    k: Kind = {
      ...{ points, lit, map: !!m.map, flat: !!m.flatShading || (lit && !thing.geometry.attributes.normal) },
      corners: m.vertexColors && !!thing.geometry.attributes.color,
      copies: !!(thing as THREE.InstancedMesh).instanceColor,
    },
    key = Object.values(k).map(Number).join('')
  let own = twins.of.get(m)
  if (!own) twins.of.set(m, (own = new Map()))
  let t = own.get(key)
  if (!t) own.set(key, (t = make(k)))
  follow(t, m, points)
  return t
}
function follow(t: THREE.ShaderMaterial, m: Any, points: boolean) {
  const u = t.uniforms
  if (m.color) u.uColor.value.copy(m.color)
  if (m.emissive) u.uGlow.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity ?? 1)
  u.uAlpha.value = m.transparent ? m.opacity : 1
  u.uCut.value = m.alphaTest || (m.transparent ? 0.002 : -1)
  u.uRough.value = m.roughness ?? (m.shininess ? Math.max(0.1, 1 - m.shininess / 120) : 1)
  u.uMetal.value = m.metalness ?? 0
  u.uSteps.value = m.isMeshToonMaterial ? 3 : 0
  if (points) u.uSize.value = m.sizeAttenuation === false ? -(m.size ?? 1) : (m.size ?? 1)
  if (u.uMap) u.uMap.value = m.map
  t.transparent = m.transparent
  t.blending = m.blending
  t.depthTest = m.depthTest
  t.depthWrite = m.depthWrite
  t.side = m.side
  t.visible = m.visible
}
type Draw = (scene: THREE.Object3D, camera: THREE.Camera) => void
/** For a browser: everything wears its twin while a picture is taken, and its own material before and after. */
export function alike(gl: THREE.WebGLRenderer) {
  const real = gl.render.bind(gl) as Draw
  gl.render = (scene, camera) => {
    const lights: THREE.Light[] = [],
      was: [Thing, THREE.Material | THREE.Material[]][] = []
    scene.updateMatrixWorld()
    scene.traverseVisible((o) => {
      if ((o as THREE.Light).isLight) lights.push(o as THREE.Light)
      const t = o as Thing
      if (!(t as THREE.Mesh).isMesh && !(t as THREE.Points).isPoints) return
      const now = twin(t)
      if (now !== (t.material as THREE.Material)) {
        was.push([t, t.material])
        t.material = now
      }
    })
    shine(lights, (scene as THREE.Scene).fog)
    try {
      real(scene, camera)
    } finally {
      for (const [t, m] of was) t.material = m
    }
  }
  return gl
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
