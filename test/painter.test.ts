/** Our own engine draws what three.js draws in a browser: ready-made materials, and values a thing sets just before its turn. */
import { expect, test } from 'bun:test'
import * as THREE from 'three'
import { shine, twin } from '../kit/materials'

const sent: { pipelines: number; values: Float32Array } = { pipelines: 0, values: new Float32Array() },
  none = () => {}
Object.assign(globalThis, {
  engine: {
    ...{ buffer: none, forget: none, texture: none, pipeline: () => sent.pipelines++ },
    draw: (_: Uint32Array, v: Uint8Array) => (sent.values = new Float32Array(v.slice().buffer)),
  },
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
  expect(() => shine([new THREE.SpotLight()], new THREE.Fog('#fff', 1, 9))).not.toThrow()
})
