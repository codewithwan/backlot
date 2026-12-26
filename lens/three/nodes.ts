/** For projects drawn with three.js: everything that moves by itself, and how large it all is, read from the scene. It only looks at the
    fields it needs, so the library itself is not a part of this kit. */
import type { Point } from '../target'

type Geometry = {
  boundingBox: { min: Three; max: Three } | null
  computeBoundingBox(): void
  drawRange?: { count: number }
}
type Three = { x: number; y: number; z: number }
export type Node = {
  uuid: string
  name: string
  visible: boolean
  children: Node[]
  matrixWorld: { elements: ArrayLike<number> }
  geometry?: Geometry
  material?: { opacity?: number; visible?: boolean; transparent?: boolean }
  isInstancedMesh?: boolean
  count?: number
  instanceMatrix?: { array: ArrayLike<number> }
  userData: Record<string, unknown>
}
export type Box = { min: [number, number, number]; max: [number, number, number] }
const mul = (a: ArrayLike<number>, b: ArrayLike<number>, at = 0) => {
  const o = new Array<number>(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] =
        a[r] * b[at + c * 4] +
        a[r + 4] * b[at + c * 4 + 1] +
        a[r + 8] * b[at + c * 4 + 2] +
        a[r + 12] * b[at + c * 4 + 3]
  return o
}
const put = (m: ArrayLike<number>, x: number, y: number, z: number): [number, number, number] => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
]
/** Every drawn piece with its own place: a mesh, or each copy of an instanced one, up to `most` of them. */
function pieces(
  root: Node,
  most: number,
  to: (name: string, m: ArrayLike<number>, g: Geometry, seen: boolean) => void,
  /** Marks and sparks are there at once and gone at once by design: `userData.brief` says so. */
  brief = true,
) {
  let n = 0
  const go = (q: Node, seen: boolean, path: string) => {
    if (q.userData.lens === false || (!brief && q.userData.brief)) return
    seen &&= q.visible
    // what is hidden costs nothing and is not counted
    if (!seen) return
    const g = q.geometry
    if (g) {
      if (!g.boundingBox) g.computeBoundingBox()
      const drawn = seen && (q.material?.opacity ?? 1) > 0.02 && q.material?.visible !== false
      if (q.isInstancedMesh && q.instanceMatrix) {
        const l = q.instanceMatrix.array
        for (let i = 0; drawn && i < Math.min(q.count ?? 0, 64) && n < most; i++, n++)
          to(`${path}#${i}`, mul(q.matrixWorld.elements, l, i * 16), g, drawn)
      } else if (drawn && n++ < most) to(path, q.matrixWorld.elements, g, drawn)
    }
    q.children.forEach((c, i) => go(c, seen, `${path}/${c.name || i}`))
  }
  go(root, true, root.name || 'all')
}
/** The middle of every piece and one of its corners, so that turning on the spot is seen as well. */
export function pointsOf(root: Node, most = 900): Point[] {
  const out: Point[] = []
  pieces(
    root,
    most,
    (name, m, g, seen) => {
      const b = g.boundingBox
      if (!b || !Number.isFinite(b.min.x)) return
      const mid = put(m, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2),
        corner = put(m, b.max.x, b.max.y, b.max.z),
        size = 2 * Math.hypot(corner[0] - mid[0], corner[1] - mid[1], corner[2] - mid[2]),
        // folded away to nothing is as good as not there, and growing out of nothing is no sudden appearance
        there = seen && size > 4e-3
      out.push({ name, at: mid, seen: there, size }, { name: `${name}^`, at: corner, seen: there, size: 0 })
    },
    false,
  )
  return out
}
export const nothing = (): Box => ({ min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] })
/** Grows a box until everything that is drawn is in it. Pieces larger than `huge` are sky and ground, not the thing;
    `counts` may leave out what only passes by. */
export function boxOf(
  root: Node,
  into = nothing(),
  huge = 160,
  counts = (_mid: number[], _size: number) => true,
): Box {
  pieces(root, 4000, (_, m, g, seen) => {
    const b = g.boundingBox
    if (!seen || !b || !Number.isFinite(b.min.x)) return
    const l = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      put(m, i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z),
    )
    if ([0, 1, 2].some((k) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k])) > huge))
      return
    const mid = put(m, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2),
      [p, q] = [l[0], l[7]]
    if (!counts(mid, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))) return
    for (const p of l)
      for (const k of [0, 1, 2]) {
        into.min[k] = Math.min(into.min[k], p[k])
        into.max[k] = Math.max(into.max[k], p[k])
      }
  })
  return into
}
export const isEmpty = (b: Box) => b.min[0] > b.max[0]
export const middleOf = (b: Box) => b.min.map((x, k) => (x + b.max[k]) / 2) as [number, number, number]
export const sizeOf = (b: Box) => (isEmpty(b) ? 1 : Math.hypot(...b.max.map((x, k) => x - b.min[k])))
/** How far a camera has to stand from the middle to have the whole box in the picture. `tan` = of half its opening upwards. */
export function standOff(b: Box, yaw: number, pitch: number, tan: number, aspect: number) {
  const c = middleOf(b),
    back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
    right = [Math.cos(yaw), 0, -Math.sin(yaw)],
    up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
    dot = (a: number[], p: number[]) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2]
  let far = 0.1
  for (let i = 0; i < 8; i++) {
    const p = [0, 1, 2].map((k) => ((i >> k) & 1 ? b.max[k] : b.min[k]) - c[k])
    far = Math.max(
      far,
      dot(p, back) + Math.max(Math.abs(dot(p, up)) / tan, Math.abs(dot(p, right)) / (tan * aspect)),
    )
  }
  return far
}
