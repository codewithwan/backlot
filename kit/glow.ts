/** The soft light of a film, for the browser: whatever is bright shines a little into its surroundings, and the corners are a
    little darker. Our own engine does the same by itself, with the same numbers: engine/src/gpu/glow.rs. */
import * as THREE from 'three'

export type Film = {
  /** Light around bright things, 0 to 1. */ glow: number
  /** Darker corners, 0 to 1. */ edge: number
}
/** A picture of its own whose colours are written as for the screen, so that see-through things mix as they do in our own engine. three.js does
    that only for pictures of glasses, hence the name. */
export function shown(t: THREE.WebGLRenderTarget) {
  t.texture.colorSpace = THREE.SRGBColorSpace
  return Object.assign(t, { isXRRenderTarget: true })
}
const STEPS = 5,
  VERT = `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  HEAD = `uniform sampler2D uFrom; uniform vec2 uStep; varying vec2 vU; 
// a point that went wrong in somebody's shader stays one point
vec3 at(vec2 u){ vec3 c = texture2D(uFrom, u).rgb; return vec3(c.r >= 0.0 ? min(c.r, 8.0) : 0.0, c.g >= 0.0 ? min(c.g, 8.0) : 0.0, c.b >= 0.0 ? min(c.b, 8.0) : 0.0); }
vec3 four(float by){ vec2 d = by * uStep; return (at(vU + d) + at(vU - d) + at(vU + vec2(d.x, -d.y)) + at(vU + vec2(-d.x, d.y))) * 0.25; }`
const pass = (body: string, more = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: `${HEAD} ${body}`,
    uniforms: { uFrom: { value: null }, uStep: { value: new THREE.Vector2() } },
    depthTest: false,
    depthWrite: false,
    ...more,
  })
export class Glow {
  private scene = shown(new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }))
  private steps = Array.from(
    { length: STEPS },
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
  )
  private bright = pass(
    `void main(){ vec3 c = four(1.0); gl_FragColor = vec4(c * smoothstep(0.72, 1.0, max(c.r, max(c.g, c.b))), 1.0); }`,
  )
  private smaller = pass(`void main(){ gl_FragColor = vec4(at(vU) * 0.2 + four(1.5) * 0.8, 1.0); }`)
  private larger = pass(`void main(){ gl_FragColor = vec4(at(vU) * 0.4 + four(1.0) * 0.6, 1.0); }`, {
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  })
  private finish = pass(
    `uniform sampler2D uLight; uniform vec2 uLook; void main(){ vec3 c = at(vU), b = min(texture2D(uLight, vU).rgb * (uLook.x * 0.14), vec3(1.0)); vec2 o = (vU - 0.5) * vec2(1.0, 0.86);
    gl_FragColor = vec4((1.0 - (1.0 - c) * (1.0 - b)) * (1.0 - uLook.y * smoothstep(0.2, 0.62, dot(o, o) * 1.6)), 1.0); }`,
    {
      uniforms: {
        uFrom: { value: null },
        uStep: { value: new THREE.Vector2() },
        uLight: { value: null },
        uLook: { value: new THREE.Vector2() },
      },
    },
  )
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.finish)
  private eye = new THREE.OrthographicCamera()
  private size = new THREE.Vector2()
  constructor() {
    this.quad.frustumCulled = false
  }
  private run(
    gl: THREE.WebGLRenderer,
    m: THREE.ShaderMaterial,
    from: THREE.WebGLRenderTarget,
    to: THREE.WebGLRenderTarget | null,
  ) {
    m.uniforms.uFrom.value = from.texture
    m.uniforms.uStep.value.set(1 / from.width, 1 / from.height)
    this.quad.material = m
    gl.setRenderTarget(to)
    gl.render(this.quad, this.eye)
  }
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, { glow, edge }: Film) {
    const { width: w, height: h } = gl.getDrawingBufferSize(this.size),
      auto = gl.autoClear
    if (this.scene.width !== w || this.scene.height !== h) {
      this.scene.setSize(w, h)
      this.steps.forEach((t, k) => t.setSize(Math.max(1, w >> (k + 1)), Math.max(1, h >> (k + 1))))
    }
    gl.setRenderTarget(this.scene)
    gl.render(scene, cam)
    // the numbers of the world, not of the passes that follow
    const { triangles, calls } = gl.info.render
    gl.autoClear = false
    for (let k = 0; k < STEPS; k++)
      this.run(gl, k ? this.smaller : this.bright, k ? this.steps[k - 1] : this.scene, this.steps[k])
    for (let k = STEPS - 2; k >= 0; k--) this.run(gl, this.larger, this.steps[k + 1], this.steps[k])
    this.finish.uniforms.uLight.value = this.steps[0].texture
    this.finish.uniforms.uLook.value.set(glow, edge)
    this.run(gl, this.finish, this.scene, null)
    gl.autoClear = auto
    Object.assign(gl.info.render, { triangles, calls })
  }
  dispose() {
    for (const t of [this.scene, ...this.steps]) t.dispose()
    for (const m of [this.bright, this.smaller, this.larger, this.finish]) m.dispose()
    this.quad.geometry.dispose()
  }
}
