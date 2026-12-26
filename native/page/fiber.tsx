/** Takes the place of @react-three/fiber: a window into a world of its own, drawn by the engine together with the menus. */
import * as THREE from 'three'
import {
  type CSSProperties,
  type ReactNode,
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'
import type { Element } from './element'

type Size = { width: number; height: number }
type Shot = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** Only this part of the window, counted from below. */ at: [number, number, number, number] | null
}
/** Stands in for three.js' renderer: remembers what should be drawn, and where. */
class Easel {
  info = { render: { triangles: 0, calls: 0 } }
  /** Soft light and darker corners for the next picture, see engine/src/gpu/glow.rs. */
  soft: { glow: number; edge: number; scale: number } | null = null
  /** Size of the world against that of the window. */ scale = 1
  film({ glow, edge }: { glow: number; edge: number }) {
    this.soft = glow || edge || Math.abs(this.scale - 1) > 0.01 ? { glow, edge, scale: this.scale } : null
  }
  shots: Shot[] = []
  private at: [number, number, number, number] | null = null
  render(scene: THREE.Object3D, camera: THREE.Camera) {
    this.shots.push({ scene: scene as THREE.Scene, camera: camera as THREE.PerspectiveCamera, at: this.at })
  }
  setScissorTest(on: boolean) {
    if (!on) this.at = null
  }
  setScissor() {}
  setViewport(x: number, y: number, w: number, h: number) {
    this.at = [x, y, w, h]
  }
}
export type State = {
  gl: Easel
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  size: Size
  setDpr: (n: number) => void
}
type Tick = { f: { current: (s: State, secs: number) => void }; order: number }
export class World {
  still = false
  ticks: Tick[] = []
  state: State
  constructor(camera: { fov?: number; near?: number; far?: number }) {
    const c = new THREE.PerspectiveCamera(camera.fov ?? 75, 1.6, camera.near ?? 0.1, camera.far ?? 1000)
    c.position.z = 5
    this.state = {
      gl: new Easel(),
      scene: new THREE.Scene(),
      camera: c,
      size: { width: 1280, height: 800 },
      setDpr: (n) => void (this.state.gl.scale = n / devicePixelRatio),
    }
  }
  /** One step, and what has to be drawn after it. */
  step(secs: number, w: number, h: number) {
    const { gl, camera, scene, size } = this.state
    if (size.width !== w || size.height !== h) Object.assign(size, { width: w, height: h })
    if (Math.abs(camera.aspect - w / h) > 1e-4) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    gl.shots = []
    gl.soft = null
    for (const t of this.ticks) t.f.current(this.state, secs)
    // somebody with an order draws by hand
    if (!this.ticks.some((t) => t.order > 0)) gl.render(scene, camera)
    return gl.shots
  }
}
/** Every window that is open, by the element that shows it. */
export const worlds = new Map<Element, World>()
const Here = createContext<World | null>(null)
const here = () => {
  const w = useContext(Here)
  if (!w) throw new Error('only inside a Canvas')
  return w
}

const FULL: CSSProperties = { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }
type Props = {
  children?: ReactNode
  frameloop?: string
  camera?: { fov?: number; near?: number; far?: number }
  onCreated?: (s: State) => void
  [k: string]: unknown
}
export function Canvas({ children, frameloop, camera, onCreated }: Props) {
  const world = useMemo(() => new World(camera ?? {}), []),
    ref = useRef<HTMLCanvasElement>(null)
  world.still = frameloop === 'never'
  useLayoutEffect(() => {
    const el = ref.current as unknown as Element
    worlds.set(el, world)
    onCreated?.(world.state)
    return () => void worlds.delete(el)
  }, [world])
  return (
    <div style={FULL}>
      <canvas
        ref={ref}
        data-world=""
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <Here value={world}>{children}</Here>
    </div>
  )
}
export function useThree<T = State>(pick?: (s: State) => T): T {
  const { state } = here()
  return pick ? pick(state) : (state as T)
}
export function useFrame(f: Tick['f']['current'], order = 0) {
  const w = here(),
    now = useRef(f)
  now.current = f
  useLayoutEffect(() => {
    const t = { f: now, order }
    w.ticks = [...w.ticks, t].sort((a, b) => a.order - b.order)
    return () => void (w.ticks = w.ticks.filter((q) => q !== t))
  }, [w, order])
}
/** `<primitive object={...} />`: something made elsewhere, put into the world. */
export function Primitive({ object }: { object: THREE.Object3D }) {
  const { state } = here()
  useLayoutEffect(() => {
    state.scene.add(object)
    return () => void state.scene.remove(object)
  }, [state, object])
  return null
}
