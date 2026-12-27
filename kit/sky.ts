/** A sky with colours from the horizon to the top, and a sun in it: to look at, and as surroundings that smooth things reflect. */
import * as THREE from 'three'
import { LIGHT } from './light'
import { FILM } from './shader'

type Colour = THREE.ColorRepresentation
type Sky = {
  top?: Colour
  horizon?: Colour
  ground?: Colour
  /** The sun: where it stands, its colour, and how large. */
  sun?: { from: readonly [number, number, number]; color?: Colour; size?: number }
}
const d = new THREE.Vector3(),
  s = new THREE.Vector3()
/** Its colour in one direction, ready for the screen. */
function shades({ top = '#3f8fd6', horizon = '#d9eef5', ground = '#6f6a5e', sun }: Sky) {
  const [t, h, g, b] = [top, horizon, ground, sun?.color ?? '#fff6e0'].map((c) => new THREE.Color(c)),
    c = new THREE.Color(),
    size = sun?.size ?? 1
  if (sun) s.fromArray(sun.from).normalize()
  return (x: number, y: number, z: number) => {
    if (y >= 0) c.copy(h).lerp(t, 1 - (1 - y) ** 2.4)
    else c.copy(h).lerp(g, 1 - (1 + Math.max(-1, y)) ** 6)
    if (sun) {
      const near = d.set(x, y, z).dot(s),
        disc = THREE.MathUtils.smoothstep(near, 1 - 0.0012 * size, 1 - 0.0008 * size),
        halo = Math.max(0, near) ** (64 / size) * 0.35 + Math.max(0, near) ** 8 * 0.12
      c.lerp(b, Math.min(1, disc + halo))
    }
    return c
  }
}
/** `dome` goes into the scene, `picture` is for `scene.environment`. */
export function sky(how: Sky = {}, radius = 400) {
  const of = shades(how),
    [w, h] = [128, 64],
    data = new Uint8Array(w * h * 4),
    c = new THREE.Color()
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const up = ((j + 0.5) / h - 0.5) * Math.PI,
        a = ((i + 0.5) / w - 0.5) * Math.PI * 2
      c.copy(of(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up))).convertLinearToSRGB()
      data.set([c.r * 255, c.g * 255, c.b * 255, 255].map(Math.round), (j * w + i) * 4)
    }
  const picture = new THREE.DataTexture(data, w, h)
  picture.mapping = THREE.EquirectangularReflectionMapping
  picture.magFilter = THREE.LinearFilter
  picture.minFilter = THREE.LinearMipmapLinearFilter
  picture.generateMipmaps = true
  picture.needsUpdate = true
  const sun = how.sun ? s.fromArray(how.sun.from).normalize().clone() : new THREE.Vector3(0, -2, 0),
    dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 24),
      new THREE.ShaderMaterial({
        ...{ side: THREE.BackSide, depthWrite: false, vertexShader: DOME, fragmentShader: AIR },
        uniforms: {
          uFilm: LIGHT.uFilm,
          uTop: { value: new THREE.Color(how.top ?? '#3f8fd6') },
          uHorizon: { value: new THREE.Color(how.horizon ?? '#d9eef5') },
          uGround: { value: new THREE.Color(how.ground ?? '#6f6a5e') },
          uSunOf: { value: new THREE.Color(how.sun?.color ?? '#fff6e0') },
          uSunTo: { value: new THREE.Vector4(sun.x, sun.y, sun.z, how.sun?.size ?? 1) },
        },
      }),
    )
  dome.name = 'sky'
  dome.renderOrder = -1000
  dome.frustumCulled = false
  return { dome, picture }
}
const DOME = `varying vec3 vTo;
void main() {
  vTo = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
}`,
  AIR = `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround; uniform vec3 uSunOf; uniform vec4 uSunTo; uniform vec2 uFilm; varying vec3 vTo;
${FILM}
void main() {
  vec3 d = normalize(vTo);
  vec3 c = d.y >= 0.0 ? mix(uHorizon, uTop, 1.0 - pow(1.0 - d.y, 2.4)) : mix(uHorizon, uGround, 1.0 - pow(1.0 + d.y, 6.0));
  float near = dot(d, uSunTo.xyz), k = max(near, 0.0);
  float sun = smoothstep(1.0 - 0.0012 * uSunTo.w, 1.0 - 0.0008 * uSunTo.w, near) + pow(k, 64.0 / uSunTo.w) * 0.35 + pow(k, 8.0) * 0.12;
  gl_FragColor = vec4(filmed(mix(c, uSunOf, min(1.0, sun))), 1.0);
  #include <colorspace_fragment>
}`
