/** Our own engine draws what three.js draws in a browser: ready-made materials, and values a thing sets just before its turn. */
import { expect, test } from 'bun:test'
import * as THREE from 'three'
import { shine } from '../kit/light'
import { twin } from '../kit/materials'
import { behind, mirror } from '../kit/mirror'
import { Sun } from '../kit/shade'
import { put } from '../native/numbers'

const sent = { pipelines: 0, values: new Float32Array(), orders: new Uint32Array() },
  none = () => {}
// the engine is the same for all tests, each gives it what it needs
const world = globalThis as unknown as { engine?: object }
Object.assign((world.engine ??= {}), {
  ...{ buffer: none, forget: none, texture: none, pipeline: () => sent.pipelines++ },
  now: () => 0,
  draw: (o: Uint32Array, v: Uint8Array) =>
    Object.assign(sent, { orders: o.slice(), values: new Float32Array(v.slice().buffer) }),
})
async function paint(...things: THREE.Object3D[]) {
  const { Painter } = await import('../native/painter'),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    painter = new Painter()
  scene.add(...things)
  camera.position.z = 5
  const view = { camera, x: 0, y: 0, w: 9, h: 9 }
  painter.paint([{ scene, view, front: false, dark: false, soft: null }], new THREE.Color())
  return painter.drawn
}
test('the everyday materials of three.js, lights and copies are all drawn', async () => {
  const box = new THREE.BoxGeometry(),
    copies = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial(), 4)
  copies.setColorAt(0, new THREE.Color('red'))
  const { calls } = await paint(
    new THREE.DirectionalLight(),
    new THREE.HemisphereLight(),
    new THREE.PointLight(),
    new THREE.Mesh(box, new THREE.MeshStandardMaterial({ flatShading: true })),
    new THREE.Mesh(box, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 })),
    new THREE.Mesh(box, new THREE.MeshToonMaterial()),
    copies,
  )
  expect(calls).toBeGreaterThanOrEqual(4)
})
test('a value set just before its turn counts for this thing only', async () => {
  const half = { value: 0 },
    m = new THREE.ShaderMaterial({
      uniforms: { uHalf: half },
      vertexShader: 'void main(){ gl_Position = projectionMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uHalf; void main(){ gl_FragColor = vec4(uHalf); }',
    }),
    [a, b] = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(), m))
  a.onBeforeRender = () => void (half.value = 0.5)
  a.onAfterRender = () => void (half.value = 0)
  await paint(a, b)
  expect([...sent.values].filter((v) => v === 0.5)).toHaveLength(1)
})
test('a value one material has not is 0 for it, and never that of its neighbour', async () => {
  const wear = (uniforms: Record<string, THREE.IUniform>) =>
      new THREE.Mesh(
        new THREE.BoxGeometry(),
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: 'void main(){ gl_Position = projectionMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform float uCloud; void main(){ gl_FragColor = vec4(uCloud, 0.0, 0.0, 1.0); }',
        }),
      ),
    seen = () => [...sent.values].filter((v) => v === 77).length,
    [has, not] = [wear({ uCloud: { value: 77 } }), wear({})]
  await paint(has, not)
  expect(seen()).toBe(1)
  // it may come while the game runs
  ;(not.material as THREE.ShaderMaterial).uniforms.uCloud = { value: 77 }
  await paint(has, not)
  expect(seen()).toBe(2)
})
test('lists of numbers lie where a shader looks for them', () => {
  const out = new Float32Array(32),
    laid = (v: unknown, many: number) => (out.fill(0), put(out, 0, v, many), [...out.subarray(0, 12)])
  expect(laid(new Float32Array([1, 2, 3]), 3)).toEqual([1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0])
  expect(laid([1, 2, 3], 3)).toEqual([1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0])
  expect(laid(new Float32Array([1, 2, 3, 4]), 2)).toEqual([1, 2, 0, 0, 3, 4, 0, 0, 0, 0, 0, 0])
  expect(laid(new Float32Array([1, 2, 3, 4, 5, 6, 7, 8]), 2).slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
})
test('a twin follows its material, and one with a shader of its own keeps it', () => {
  const m = new THREE.MeshStandardMaterial({ color: '#ff0000' }),
    mesh = new THREE.Mesh(new THREE.BoxGeometry(), m),
    t = twin(mesh)
  expect(t.uniforms.uColor.value.getHexString()).toBe('ff0000')
  m.color.set('#00ff00')
  expect(twin(mesh)).toBe(t)
  expect(t.uniforms.uColor.value.getHexString()).toBe('00ff00')
  const own = new THREE.ShaderMaterial()
  expect(twin(new THREE.Mesh(new THREE.BoxGeometry(), own))).toBe(own)
  expect(() => shine([new THREE.SpotLight()], { fog: new THREE.Fog('#fff', 1, 9) })).not.toThrow()
})

/** Things that throw a shadow on a floor that shines. */
function lit() {
  const sun = new THREE.DirectionalLight(),
    box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()),
    floor = mirror(new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial()))
  sun.position.set(1, 2, 3)
  sun.castShadow = box.castShadow = floor.receiveShadow = true
  return { sun, box, floor }
}
test('shadows and mirrors are drawn before the picture itself, each on a sheet of its own', async () => {
  const { sun, box, floor } = lit()
  await paint(sun, box, floor)
  // 5 = begins a sheet: its number, its size, whether it is smooth
  expect([...sent.orders.slice(0, 5)]).toEqual([5, sent.orders[1], 2048, 2048, 0])
  const { calls } = await paint(...Object.values(lit())),
    dark = new THREE.DirectionalLight()
  // box for the light, box in the mirror, both in the picture
  expect(calls).toBe(4)
  await paint(dark, new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()))
  expect(sent.orders[0]).toBe(0)
})
test('a mirror seen from behind shows nothing', () => {
  const { floor } = lit(),
    camera = new THREE.PerspectiveCamera()
  camera.position.z = 5
  camera.updateMatrixWorld()
  expect(behind(floor, camera, true, 0)?.position.z).toBeCloseTo(-5)
  floor.rotation.y = Math.PI
  floor.updateMatrixWorld()
  expect(behind(floor, camera, true, 0)).toBeNull()
})
test('sprites, lines and a box with six materials are drawn too', async () => {
  const six = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial()),
    line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)])
  const { calls } = await paint(
    new THREE.Mesh(new THREE.BoxGeometry(), six),
    new THREE.Sprite(),
    new THREE.LineLoop(line, new THREE.LineBasicMaterial()),
    new THREE.LineSegments(line, new THREE.LineBasicMaterial()),
  )
  expect(calls).toBe(9)
})
test('the shadow of a sun that follows moves by whole points', () => {
  const sun = new Sun({ from: [0, 1, 0], around: 10, size: 1000 })
  sun.follow(new THREE.Vector3(0.013, 0, 0.027))
  const { x, z } = sun.target.position
  for (const n of [x, z]) expect(Math.abs(n / 0.02 - Math.round(n / 0.02))).toBeLessThan(1e-6)
})
