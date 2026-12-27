/** Shapes as distances: a field says for every place how far away the surface is, less than nothing inside. Two fields melt into each other like
    clay, and that is how a shoulder becomes one with a chest. */
export type V3 = readonly [number, number, number]
export type Field = (x: number, y: number, z: number) => number

const { abs, hypot, max, min, sqrt } = Math
export const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const soft = (x: number, a = 0, b = 1) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export const ball =
  ([a, b, c]: V3, r: number): Field =>
  (x, y, z) =>
    hypot(x - a, y - b, z - c) - r
/** A ball with three sizes, and turned if asked: around x first, then z, then y. */
export function egg(c: V3, r: V3, turn?: V3): Field {
  const [a, b, d] = c,
    [p, q, s] = r,
    go = (x: number, y: number, z: number) => {
      const k0 = sqrt((x / p) ** 2 + (y / q) ** 2 + (z / s) ** 2),
        k1 = sqrt((x / (p * p)) ** 2 + (y / (q * q)) ** 2 + (z / (s * s)) ** 2)
      return k1 < 1e-9 ? -min(p, q, s) : (k0 * (k0 - 1)) / k1
    }
  return turn ? at(c, turn, go) : (x, y, z) => go(x - a, y - b, z - d)
}
/** Puts a field that was made around nothing to a place, turned. */
export function at(c: V3, turn: V3, f: Field): Field {
  const m = turned(turn)
  return (x, y, z) => {
    const [u, v, w] = [x - c[0], y - c[1], z - c[2]]
    return f(m[0] * u + m[3] * v + m[6] * w, m[1] * u + m[4] * v + m[7] * w, m[2] * u + m[5] * v + m[8] * w)
  }
}
/** Rows of a turn around x, then z, then y. */
export function turned([rx, ry, rz]: V3) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
  // y * z * x
  return [c * e, -c * f * a + d * b, c * f * b + d * a, f, e * a, -e * b, -d * e, d * f * a + c * b, -d * f * b + c * a]
}
/** A stick from one place to another, thick as said at both ends. */
export function pill(p: V3, q: V3, r0: number, r1 = r0): Field {
  const [bx, by, bz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
    l = bx * bx + by * by + bz * bz || 1e-9
  return (x, y, z) => {
    const [u, v, w] = [x - p[0], y - p[1], z - p[2]],
      k = clamp((u * bx + v * by + w * bz) / l)
    return hypot(u - bx * k, v - by * k, w - bz * k) - (r0 + (r1 - r0) * k)
  }
}
/** A box with round edges. */
export function box(c: V3, h: V3, r: number, turn: V3 = [0, 0, 0]): Field {
  const [a, b, d] = [h[0] - r, h[1] - r, h[2] - r]
  return at(c, turn, (x, y, z) => {
    const [u, v, w] = [abs(x) - a, abs(y) - b, abs(z) - d]
    return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r
  })
}
/** A curved string through points, each with its own thickness, and flattened if `flat` says so along a direction. */
export function string(points: readonly (readonly [number, number, number, number])[], fine = 5, k = 0): Field {
  const l: [number, number, number, number][] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [points[max(0, i - 1)], points[i], points[i + 1], points[min(points.length - 1, i + 2)]]
    for (let j = 0; j < fine; j++) {
      const t = j / fine
      l.push(
        [0, 1, 2, 3].map(
          (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
        ) as never,
      )
    }
  }
  l.push([...points[points.length - 1]])
  const parts = l.slice(1).map((q, i) => pill(l[i] as never, q as never, max(1e-4, l[i][3]), max(1e-4, q[3]))),
    // far away one ball around everything is enough
    mid = [0, 1, 2].map((n) => l.reduce((s, p) => s + p[n], 0) / l.length),
    far = max(...l.map((p) => hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + p[3]))
  return (x, y, z) => {
    const near = hypot(x - mid[0], y - mid[1], z - mid[2]) - far
    if (near > far + 0.05) return near
    let d = 1e9
    for (const f of parts) d = k ? smin(d, f(x, y, z), k) : min(d, f(x, y, z))
    return d
  }
}
export function smin(a: number, b: number, k: number) {
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}
/** Melts them together, `k` wide. */
export function melt(k: number, ...l: readonly Field[]): Field {
  return (x, y, z) => {
    let d = l[0](x, y, z)
    for (let i = 1; i < l.length; i++) d = k ? smin(d, l[i](x, y, z), k) : min(d, l[i](x, y, z))
    return d
  }
}
/** Takes something out, with an edge as soft as `k`. */
export const cut =
  (a: Field, b: Field, k = 0): Field =>
  (x, y, z) =>
    k ? -smin(-a(x, y, z), b(x, y, z), k) : max(a(x, y, z), -b(x, y, z))
/** Only what is inside both. */
export const both =
  (a: Field, b: Field, k = 0): Field =>
  (x, y, z) =>
    k ? -smin(-a(x, y, z), -b(x, y, z), k) : max(a(x, y, z), b(x, y, z))
/** The same on the left and on the right: made only for the left, where x is more than nothing. */
export const twin =
  (f: Field): Field =>
  (x, y, z) =>
    f(abs(x), y, z)
export const grow =
  (f: Field, by: number): Field =>
  (x, y, z) =>
    f(x, y, z) - by

/** Chance that is the same for the same number. */
export const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const spot = (i: number, j: number, k: number) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Soft chance in space, -1 to 1. */
export function noise(x: number, y: number, z: number) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)],
    s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10),
    [u, v, w] = [s(x - i), s(y - j), s(z - k)]
  let sum = 0
  for (let q = 0; q < 8; q++)
    sum += spot(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) * (q & 1 ? u : 1 - u) * ((q >> 1) & 1 ? v : 1 - v) * (q >> 2 ? w : 1 - w)
  return sum * 2 - 1
}
/** The way out of a surface. */
export function slope(f: Field, x: number, y: number, z: number, e = 6e-4): [number, number, number] {
  const a = f(x + e, y - e, z - e),
    b = f(x - e, y - e, z + e),
    c = f(x - e, y + e, z - e),
    d = f(x + e, y + e, z + e),
    n = [a - b - c + d, -a - b + c + d, -a + b - c + d],
    l = hypot(n[0], n[1], n[2]) || 1
  return [n[0] / l, n[1] / l, n[2] / l]
}
