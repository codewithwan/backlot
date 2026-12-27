/** Photographs small things of clay for the menus: one light from the upper left, soft shadows, and ink around it. Every picture on a button is taken
    like this, so that all of them belong together. What is photographed stands in icons.ts. */
import { ball, box, clamp, egg, type Field, melt, pill, slope, soft, string, type V3 } from './field'
import { png } from './glb'

export type Paint = string | ((x: number, y: number, z: number) => string)
/** One piece of clay, in one colour or with a pattern. `shine` = wet or polished, 0 to 1. `lit` = it glows by itself. */
export type Part = { f: Field; c: Paint; shine?: number; lit?: number }
type P2 = readonly [number, number]

const INK = [27, 20, 36] as const,
  { abs, hypot, max, min, round, sqrt } = Math,
  hexes = new Map<string, readonly [number, number, number]>(),
  rgb = (c: string) => {
    let q = hexes.get(c)
    if (!q) hexes.set(c, (q = [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255) as never))
    return q
  }
/** Something flat cut out of clay and pressed soft at its edges, `thick` from front to back. */
export function slab(points: readonly P2[], thick = 0.16, edge = 0.09, z = 0): Field {
  const n = points.length
  return (x, y, w) => {
    let [d, inside] = [1e9, false]
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = points[i],
        [bx, by] = [points[j][0] - ax, points[j][1] - ay],
        k = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1e-9)),
        [u, v] = [x - ax - bx * k, y - ay - by * k]
      d = min(d, u * u + v * v)
      if (ay > y !== ay + by > y && x < (bx * (y - ay)) / by + ax) inside = !inside
    }
    const a = (inside ? -sqrt(d) : sqrt(d)) + edge,
      b = abs(w - z) - thick + edge
    return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - edge
  }
}
/** The same points as a soft line that closes. */
export const round2 = (points: readonly P2[], fine = 6): P2[] =>
  points.flatMap((b, i) => {
    const n = points.length,
      [a, c, d] = [points[(i + n - 1) % n], points[(i + 1) % n], points[(i + 2) % n]]
    return Array.from({ length: fine }, (_, j) => {
      const t = j / fine
      return [0, 1].map((o) => 0.5 * (2 * b[o] + (c[o] - a[o]) * t + (2 * a[o] - 5 * b[o] + 4 * c[o] - d[o]) * t * t + (3 * b[o] - a[o] - 3 * c[o] + d[o]) * t ** 3)) as unknown as P2
    })
  })
/** A thick arrow along a way, its head at the end. */
export function arrow(way: readonly (readonly [number, number])[], fat = 0.09, head = 0.26, z = 0): Field {
  const [q, p] = [way[way.length - 2], way[way.length - 1]],
    l = hypot(p[0] - q[0], p[1] - q[1]),
    [u, v] = [(p[0] - q[0]) / l, (p[1] - q[1]) / l],
    tip = (a: number, b: number): P2 => [p[0] + u * a - v * b, p[1] + v * a + u * b]
  return melt(0.03, string(way.map(([x, y]) => [x, y, z, fat] as const), 7), slab([tip(head * 1.05, 0), tip(-head * 0.35, head), tip(-head * 0.35, -head)], 0.12, 0.07, z))
}
export const star = (x: number, y: number, r: number, inner: number, many: number, turn = 0): P2[] =>
  Array.from({ length: many * 2 }, (_, i) => {
    const [a, q] = [(i / many) * Math.PI + turn, i % 2 ? inner : r]
    return [x + Math.sin(a) * q, y + Math.cos(a) * q]
  })
export { ball, box, egg, melt, pill, string, type V3 }

const LIGHT = [-0.5, 0.68, 0.54] as const,
  HALF = [-0.29, 0.39, 0.874] as const
/** One place on the clay, ready for the picture. */
function shade(part: Part, f: Field, x: number, y: number, z: number) {
  const [a, b, c] = slope(part.f, x, y, z, 2e-3),
    base = rgb(typeof part.c === 'string' ? part.c : part.c(x, y, z)),
    d = a * LIGHT[0] + b * LIGHT[1] + c * LIGHT[2]
  let [dark, near] = [1, 0]
  // what stands between it and the light
  for (let t = 0.05; t < 0.8; t += 0.05) dark = min(dark, clamp(0.5 + (7 * f(x + LIGHT[0] * t, y + LIGHT[1] * t, z + LIGHT[2] * t)) / t / 2))
  for (let i = 1; i < 5; i++) near += (i * 0.05 - f(x + a * i * 0.05, y + b * i * 0.05, z + c * i * 0.05)) / 2 ** i
  const open = clamp(1 - 4.2 * near, 0.25, 1),
    // light and shadow meet softly, but they do meet: that is what reads when it is small
    sun = soft(d, -0.12, 0.42) * (0.25 + 0.75 * dark),
    edge = clamp(1 - c) ** 2.2 * clamp(0.35 + a * 0.7 + b * 0.3),
    glint = part.shine ? soft(a * HALF[0] + b * HALF[1] + c * HALF[2], 0.93 - part.shine * 0.02, 0.985) * part.shine * dark : 0
  return [0, 1, 2].map((n) => {
    const cold = [0.5, 0.45, 0.66][n],
      lit = (cold + (1.1 - cold) * sun) * (0.45 + 0.55 * open) + 0.12 * clamp(-b) * open,
      k = part.lit ? lit + (1.08 - lit) * part.lit : lit
    return 255 * clamp(base[n] * k + [1, 0.9, 0.72][n] * (edge * 0.3 + glint * 0.8))
  })
}
type Shot = { wide?: number; tall?: number; /** How much is in the picture, from the middle to the upper rim. */ reach?: number; line?: number; fine?: number }
export function photo(parts: readonly Part[], { wide = 192, tall = wide, reach = 1.04, line = 5.2, fine = 3 }: Shot = {}) {
  const [W, H] = [wide * fine, tall * fine],
    all = parts.map((p) => p.f),
    f: Field = (x, y, z) => {
      let d = 9
      for (const g of all) d = min(d, g(x, y, z))
      return d
    },
    deep = new Float32Array(W * H).fill(-9),
    who = new Int16Array(W * H).fill(-1),
    col = new Uint8Array(W * H * 3),
    unit = (2 * reach) / H
  // most of a picture is empty: one look through the middle of a tile says whether anything can be in it
  const TILE = 12,
    empty = new Uint8Array(Math.ceil(W / TILE) * Math.ceil(H / TILE))
  empty.forEach((_, n) => {
    const w = Math.ceil(W / TILE),
      [x, y] = [((n % w) * TILE + TILE / 2 - W / 2) * unit, (H / 2 - Math.floor(n / w) * TILE - TILE / 2) * unit]
    let least = 9
    for (let z = 1.3; z > -1.2 && least > 0; ) {
      const d = f(x, y, z)
      least = min(least, d)
      z -= max(0.01, d - TILE * unit * 0.5)
    }
    if (least > TILE * unit * 1.1) empty[n] = 1
  })
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      if (empty[Math.floor(j / TILE) * Math.ceil(W / TILE) + Math.floor(i / TILE)]) continue
      const [x, y] = [(i + 0.5 - W / 2) * unit, (H / 2 - j - 0.5) * unit]
      let z = 1.3,
        d = 9
      for (let n = 0; n < 70 && z > -1.2 && d > 0.002; n++) z -= (d = f(x, y, z)) * 0.92
      if (d > 0.006) continue
      let [near, id] = [9, 0]
      all.forEach((g, n) => {
        const q = g(x, y, z)
        if (q < near) [near, id] = [q, n]
      })
      const e = j * W + i
      deep[e] = z
      who[e] = id
      col.set(shade(parts[id], f, x, y, z).map(round), e * 3)
    }
  // ink: thick around everything, thin where one thing lies before another
  const [L, T] = [line * fine, line * 0.42 * fine],
    out = new Uint8Array(wide * tall * 4),
    far = new Float32Array(W * H).fill(1e6),
    inner = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    let d = 1e6
    for (let x = 0; x < W; x++) far[y * W + x] = d = who[y * W + x] >= 0 ? 0 : d + 1
    d = 1e6
    for (let x = W - 1; x >= 0; x--) far[y * W + x] = min(far[y * W + x], (d = who[y * W + x] >= 0 ? 0 : d + 1))
  }
  const R = Math.ceil(T)
  for (let y = R; y < H - R; y++)
    for (let x = R; x < W - R; x++) {
      const e = y * W + x
      if (who[e] < 0) continue
      for (let v = -R; v <= R && !inner[e]; v += 2)
        for (let u = -R; u <= R; u += 2) {
          const q = e + v * W + u
          // the line lies on what is behind
          if (who[q] >= 0 && deep[q] - deep[e] > (who[q] === who[e] ? 0.2 : 0.045) && u * u + v * v <= T * T) {
            inner[e] = 1
            break
          }
        }
    }
  const near = Math.ceil(L) + 1
  for (let y = 0; y < tall; y++)
    for (let x = 0; x < wide; x++) {
      const sum = [0, 0, 0, 0]
      for (let v = 0; v < fine; v++)
        for (let u = 0; u < fine; u++) {
          const [i, j] = [x * fine + u, y * fine + v],
            e = j * W + i
          let on = who[e] >= 0
          const clay = on && !inner[e]
          for (let q = -near; !on && q <= near; q++) if (j + q >= 0 && j + q < H && hypot(q, far[e + q * W]) < L) on = true
          if (!on) continue
          for (let o = 0; o < 3; o++) sum[o] += clay ? col[e * 3 + o] : INK[o]
          sum[3]++
        }
      if (sum[3]) out.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], (255 * sum[3]) / fine ** 2], (y * wide + x) * 4)
    }
  return png(wide, out, tall, 4)
}
