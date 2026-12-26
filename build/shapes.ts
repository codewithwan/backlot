/** Shapes and numbers, small on the disk, for `engine.shapes`: what a game makes once in its `ahead` file instead of at every start. Read by
    engine/src/shapes.rs. */
import { deflateSync } from 'node:zlib'

export type Numbers = Float32Array | Uint16Array | Uint32Array | Uint8Array
export type Shape = {
  attributes: Record<string, { itemSize: number; array: unknown }>
  index: { array: unknown } | null
  boundingSphere: { center: { x: number; y: number; z: number }; radius: number } | null
  computeBoundingSphere(): void
}
/** `step` = how many belong together, `fine` = steps per unit. */
type Part = { a: Numbers; step: number; fine: number }

/** Whole numbers, each as its distance from the one before it, first bytes first: that packs best. */
function squeeze({ a, step, fine }: Part): Uint8Array {
  const n = a.length,
    out = new Uint8Array(n * 4),
    whole = new Int32Array(n)
  for (let i = 0; i < n; i++) whole[i] = Math.round(a[i] * fine)
  for (let i = 0; i < n; i++) {
    const d = whole[i] - (i >= step ? whole[i - step] : 0),
      // small distances both ways become small numbers
      z = ((d << 1) ^ (d >> 31)) >>> 0
    for (let b = 0; b < 4; b++) out[b * n + i] = (z >>> (b * 8)) & 255
  }
  return out
}
/** `fine(list, attribute)` = steps per unit for one attribute; `map` = plain data that goes along. */
export function packShapes(
  all: Record<string, Shape[]>,
  numbers: Record<string, Part> = {},
  map: object = {},
  fine: (list: string, attribute: string) => number = () => 4096,
): Uint8Array {
  const arrays: Part[] = [],
    at = new Map<unknown, number>(),
    add = (a: Numbers, step: number, f: number) => {
      if (!at.has(a)) at.set(a, arrays.push({ a, step, fine: f }) - 1)
      return at.get(a)!
    }
  const alone = Object.fromEntries(Object.entries(numbers).map(([k, q]) => [k, add(q.a, q.step, q.fine)]))
  const shapes = Object.fromEntries(
    Object.entries(all).map(([name, list]) => [
      name,
      list.map((g) => {
        if (!g.boundingSphere) g.computeBoundingSphere()
        const s = g.boundingSphere!
        return {
          parts: Object.entries(g.attributes).map(([k, q]) => [
            k,
            q.itemSize,
            add(q.array as Numbers, q.itemSize, fine(name, k)),
          ]),
          index: add(g.index!.array as Numbers, 1, 1),
          ball: [s.center.x, s.center.y, s.center.z, s.radius],
        }
      }),
    ]),
  )
  const text = new TextEncoder().encode(JSON.stringify({ alone, shapes, map })),
    head = new Uint32Array(2 + arrays.length * 4)
  head.set([text.length, arrays.length])
  arrays.forEach(({ a, step, fine: f }, i) =>
    head.set(
      [
        a instanceof Float32Array ? 0 : a instanceof Uint16Array ? 1 : a instanceof Uint32Array ? 2 : 3,
        ...[a.length, step, f],
      ],
      2 + i * 4,
    ),
  )
  return deflateSync(Buffer.concat([Buffer.from(head.buffer), text, ...arrays.map(squeeze)]), { level: 9 })
}
