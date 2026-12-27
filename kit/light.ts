/** The light of a scene, as the shader in kit/shader.ts reads it. Shared by everything: set once for every look at a scene. */
import * as THREE from 'three'

export const SUNS = 3,
  LAMPS = 6,
  /** Lights that throw a shadow at the same time. */
  SHADES = 3
const threes = (n: number) => Array.from({ length: n }, () => new THREE.Vector3()),
  fours = (n: number) => Array.from({ length: n }, () => new THREE.Vector4())
export const LIGHT = {
  uAir: { value: new THREE.Color(0, 0, 0) },
  uSky: { value: new THREE.Color(0, 0, 0) },
  uGround: { value: new THREE.Color(0, 0, 0) },
  /** Where it comes from, and which shadow is its own, or -1. */ uSunTo: { value: fours(SUNS) },
  uSunOf: { value: threes(SUNS) },
  /** Where it hangs, and how far it reaches. */ uLampAt: { value: fours(LAMPS) },
  uLampOf: { value: threes(LAMPS) },
  /** Where a spot looks, and the cosine of its edge; -2 for a lamp that shines everywhere. */
  uLampTo: { value: fours(LAMPS) },
  /** The cosine from which on it is all there, and which shadow is its own, or -1. */
  uLampCone: { value: Array.from({ length: LAMPS }, () => new THREE.Vector2()) },
  uFog: { value: new THREE.Color() },
  uFar: { value: new THREE.Vector3() },
  /** What the lights see, each on its own part of one picture. */ uShade: {
    value: null as THREE.Texture | null,
  },
  uShadeWide: { value: new THREE.Vector2(1, 1) },
  /** From the world into the picture of a light: four columns each. */ uShadeTo: {
    value: fours(SHADES * 4),
  },
  /** Its part of the picture: start and size, 0 to 1. */ uShadeIn: { value: fours(SHADES) },
  /** How far off the skin it is measured, how much nearer counts as the same, how dark (below nothing: a spot), how soft. */
  uShadeHow: { value: fours(SHADES) },
  uEnv: { value: null as THREE.Texture | null },
  /** Its smallest copy, and how strong. */ uEnvHow: { value: new THREE.Vector2() },
  /** How much of the curve of a film lies over the colours, and how long it is exposed. */ uFilm: {
    value: new THREE.Vector2(0, 1),
  },
}
/** A light with a shadow of its own, and which part of the picture belongs to it. */
export type Casting = THREE.DirectionalLight | THREE.SpotLight
const at = new THREE.Vector3(),
  to = new THREE.Vector3(),
  c = new THREE.Color()

/** From where to where a light shines. A target that nobody put into the scene stands where it was put all the same. */
function way(l: Casting) {
  if (!l.target.parent) l.target.updateMatrixWorld()
  at.setFromMatrixPosition(l.matrixWorld)
  return to.copy(at).sub(new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld)).normalize()
}
export function shine(
  lights: readonly THREE.Light[],
  scene: {
    fog?: THREE.Fog | THREE.FogExp2 | null
    environment?: THREE.Texture | null
    environmentIntensity?: number
  },
  casting: readonly THREE.Light[] = [],
) {
  const { uAir, uSky, uGround, uSunOf, uLampOf } = LIGHT
  for (const u of [uAir, uSky, uGround]) u.value.setRGB(0, 0, 0)
  for (const u of [uSunOf, uLampOf]) for (const v of u.value) v.set(0, 0, 0)
  let suns = 0,
    lamps = 0
  for (const l of lights) {
    c.copy(l.color).multiplyScalar(l.intensity)
    if (l instanceof THREE.HemisphereLight) {
      uSky.value.add(c)
      uGround.value.add(c.copy(l.groundColor).multiplyScalar(l.intensity))
    } else if (l instanceof THREE.DirectionalLight && suns < SUNS) {
      const { x, y, z } = way(l)
      LIGHT.uSunTo.value[suns].set(x, y, z, casting.indexOf(l))
      uSunOf.value[suns++].set(c.r, c.g, c.b)
    } else if ((l instanceof THREE.PointLight || l instanceof THREE.SpotLight) && lamps < LAMPS)
      lamp(l, lamps++, casting.indexOf(l))
    else if (l instanceof THREE.AmbientLight) uAir.value.add(c)
  }
  weather(scene)
}
function lamp(l: THREE.PointLight | THREE.SpotLight, i: number, shade: number) {
  const { uLampAt, uLampOf, uLampTo, uLampCone } = LIGHT
  uLampOf.value[i].set(c.r, c.g, c.b)
  if (l instanceof THREE.SpotLight) {
    const { x, y, z } = way(l)
    uLampTo.value[i].set(x, y, z, Math.cos(l.angle))
    uLampCone.value[i].set(Math.cos(l.angle * (1 - l.penumbra)) + 1e-4, shade)
  } else {
    at.setFromMatrixPosition(l.matrixWorld)
    uLampTo.value[i].set(0, 1, 0, -2)
    uLampCone.value[i].set(-1, -1)
  }
  uLampAt.value[i].set(at.x, at.y, at.z, l.distance || 1e4)
}
function weather({ fog, environment, environmentIntensity = 1 }: Parameters<typeof shine>[1]) {
  const { uFog, uFar, uEnv, uEnvHow } = LIGHT
  uFar.value.set(0, 0, 0)
  if (fog) {
    uFog.value.copy(fog.color)
    if (fog instanceof THREE.FogExp2) uFar.value.set(0, 0, fog.density)
    else uFar.value.set(fog.near, fog.far, 0)
  }
  uEnv.value = environment ?? null
  uEnvHow.value.set(environment ? small(environment) : 0, environmentIntensity)
}
/** The number of the smallest copy of a picture. */
export const small = (t: THREE.Texture) => {
  const { width = 1, height = 1 } = (t.image ?? {}) as { width?: number; height?: number }
  return Math.log2(Math.max(width, height))
}
