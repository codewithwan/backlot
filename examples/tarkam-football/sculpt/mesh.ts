/** From a field to corners and sides: a net over the surface, and then as few sides as the shape allows. */
import { type Field, slope, type V3 } from './field'

export type Mesh = { at: Float64Array; sides: Uint32Array }
export type Bounds = readonly [V3, V3]

/** A net of squares over the surface, `h` wide. */
export function net(f: Field, [lo, hi]: Bounds, h: number): Mesh {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1),
    [nx, ny, nz] = n,
    d = new Float32Array(nx * ny * nz),
    id = (i: number, j: number, k: number) => i + nx * (j + ny * k),
    B = 4
  // whole blocks that are far from the surface are not looked at closely
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const c = f(lo[0] + (i0 + B / 2) * h, lo[1] + (j0 + B / 2) * h, lo[2] + (k0 + B / 2) * h),
          far = Math.abs(c) > B * h * 1.75
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++) d[id(i, j, k)] = far ? c : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
      }
  const point = new Int32Array(d.length).fill(-1),
    at: number[] = [],
    sides: number[] = []
  for (let k = 0; k + 1 < nz; k++)
    for (let j = 0; j + 1 < ny; j++)
      for (let i = 0; i + 1 < nx; i++) {
        let mask = 0
        for (let q = 0; q < 8; q++) if (d[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))] < 0) mask |= 1 << q
        if (!mask || mask === 255) continue
        let [x, y, z, m] = [0, 0, 0, 0]
        for (let q = 0; q < 8; q++)
          for (const b of [1, 2, 4]) {
            if (q & b) continue
            const r = q | b
            if (((mask >> q) & 1) === ((mask >> r) & 1)) continue
            const p = (e: number) => d[id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))],
              t = p(q) / (p(q) - p(r))
            x += (q & 1) + (b === 1 ? t : 0)
            y += ((q >> 1) & 1) + (b === 2 ? t : 0)
            z += (q >> 2) + (b === 4 ? t : 0)
            m++
          }
        point[id(i, j, k)] = at.length / 3
        at.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h)
      }
  const quad = (a: number, b: number, c: number, e: number, turn: boolean) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return
    if (turn) sides.push(a, c, b, a, e, c)
    else sides.push(a, b, c, a, c, e)
  }
  for (let k = 1; k + 1 < nz; k++)
    for (let j = 1; j + 1 < ny; j++)
      for (let i = 1; i + 1 < nx; i++) {
        const o = d[id(i, j, k)] < 0,
          P = (a: number, b: number, c: number) => point[id(i - a, j - b, k - c)]
        if (o !== d[id(i + 1, j, k)] < 0) quad(P(0, 1, 1), P(0, 0, 1), P(0, 0, 0), P(0, 1, 0), !o)
        if (o !== d[id(i, j + 1, k)] < 0) quad(P(1, 0, 1), P(1, 0, 0), P(0, 0, 0), P(0, 0, 1), !o)
        if (o !== d[id(i, j, k + 1)] < 0) quad(P(1, 1, 0), P(0, 1, 0), P(0, 0, 0), P(1, 0, 0), !o)
      }
  const out = Float64Array.from(at)
  // from the net down onto the surface itself
  for (let i = 0; i < out.length; i += 3) pull(f, out, i, h * 0.6)
  return { at: out, sides: Uint32Array.from(sides) }
}
function pull(f: Field, at: Float64Array, i: number, most: number) {
  for (let r = 0; r < 2; r++) {
    const d = f(at[i], at[i + 1], at[i + 2]),
      n = slope(f, at[i], at[i + 1], at[i + 2]),
      k = Math.max(-most, Math.min(most, d))
    for (let q = 0; q < 3; q++) at[i + q] -= n[q] * k
  }
}
/** Takes sides away where they matter least, until `many` are left. `worth` makes a place more important. */
export function fewer({ at: from, sides: s }: Mesh, many: number, worth: (x: number, y: number, z: number) => number = () => 1): Mesh {
  const n = from.length / 3,
    at = Float64Array.from(from),
    sides = Uint32Array.from(s),
    alive = new Uint8Array(sides.length / 3).fill(1),
    around: Set<number>[] = Array.from({ length: n }, () => new Set()),
    Q = new Float64Array(n * 10),
    age = new Uint32Array(n),
    gone = new Uint8Array(n)
  const normal = (a: number, b: number, c: number, out: Float64Array) => {
    const [ux, uy, uz, vx, vy, vz] = [
      at[b * 3] - at[a * 3], at[b * 3 + 1] - at[a * 3 + 1], at[b * 3 + 2] - at[a * 3 + 2],
      at[c * 3] - at[a * 3], at[c * 3 + 1] - at[a * 3 + 1], at[c * 3 + 2] - at[a * 3 + 2],
    ]
    out[0] = uy * vz - uz * vy
    out[1] = uz * vx - ux * vz
    out[2] = ux * vy - uy * vx
    return Math.hypot(out[0], out[1], out[2])
  }
  const N = new Float64Array(3),
    M = new Float64Array(3)
  for (let t = 0; t < alive.length; t++) {
    const [a, b, c] = [sides[t * 3], sides[t * 3 + 1], sides[t * 3 + 2]],
      l = normal(a, b, c, N)
    for (const v of [a, b, c]) around[v].add(t)
    if (l < 1e-14) continue
    const [x, y, z] = [N[0] / l, N[1] / l, N[2] / l],
      d = -(x * at[a * 3] + y * at[a * 3 + 1] + z * at[a * 3 + 2]),
      w = l * 0.5 * worth(at[a * 3], at[a * 3 + 1], at[a * 3 + 2]),
      q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]
    for (const v of [a, b, c]) for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i] * w
  }
  const cost = (a: number, b: number, x: number, y: number, z: number) => {
    const q = (i: number) => Q[a * 10 + i] + Q[b * 10 + i]
    return (
      q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9)
    )
  }
  /** The best place for two corners that become one: of both ends and the middle, and where the planes meet if that is near. */
  const best = (a: number, b: number): [number, number, number, number] => {
    const [ax, ay, az, bx, by, bz] = [at[a * 3], at[a * 3 + 1], at[a * 3 + 2], at[b * 3], at[b * 3 + 1], at[b * 3 + 2]],
      q = (i: number) => Q[a * 10 + i] + Q[b * 10 + i],
      long = Math.hypot(ax - bx, ay - by, az - bz)
    let out: [number, number, number, number] = [0, 0, 0, Infinity]
    const tryIt = (x: number, y: number, z: number) => {
      const c = cost(a, b, x, y, z)
      if (c < out[3]) out = [x, y, z, c]
    }
    tryIt((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
    tryIt(ax, ay, az)
    tryIt(bx, by, bz)
    const [A, B, C, D, E, F] = [q(0), q(1), q(2), q(4), q(5), q(7)],
      det = A * (D * F - E * E) - B * (B * F - E * C) + C * (B * E - D * C)
    if (Math.abs(det) > 1e-3 * Math.abs(A * D * F) + 1e-30) {
      const [p, r, s] = [-q(3), -q(6), -q(8)],
        x = (p * (D * F - E * E) - B * (r * F - E * s) + C * (r * E - D * s)) / det,
        y = (A * (r * F - E * s) - p * (B * F - E * C) + C * (B * s - r * C)) / det,
        z = (A * (D * s - r * E) - B * (B * s - r * C) + p * (B * E - D * C)) / det
      if (Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2, z - (az + bz) / 2) < long) tryIt(x, y, z)
    }
    // long thin sides cost a little, so flat places stay even
    out[3] = Math.max(0, out[3]) + long ** 4 * 2e-4 * worth(out[0], out[1], out[2])
    return out
  }
  type Pair = [cost: number, a: number, b: number, ageA: number, ageB: number]
  const heap: Pair[] = []
  const push = (p: Pair) => {
      let i = heap.push(p) - 1
      while (i) {
        const u = (i - 1) >> 1
        if (heap[u][0] <= p[0]) break
        heap[i] = heap[u]
        i = u
      }
      heap[i] = p
    },
    pop = () => {
      const top = heap[0],
        last = heap.pop()!
      if (heap.length) {
        let i = 0
        for (;;) {
          let c = i * 2 + 1
          if (c >= heap.length) break
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++
          if (heap[c][0] >= last[0]) break
          heap[i] = heap[c]
          i = c
        }
        heap[i] = last
      }
      return top
    }
  const offer = (a: number, b: number) => push([best(a, b)[3], a, b, age[a], age[b]]),
    beside = (v: number) => {
      const out = new Set<number>()
      for (const t of around[v]) for (let i = 0; i < 3; i++) if (sides[t * 3 + i] !== v) out.add(sides[t * 3 + i])
      return out
    }
  for (let v = 0; v < n; v++) for (const w of beside(v)) if (v < w) offer(v, w)
  let left = alive.length
  while (left > many && heap.length) {
    const [, a, b, ga, gb] = pop()
    if (gone[a] || gone[b] || age[a] !== ga || age[b] !== gb) continue
    // only two corners may touch both, or the surface would fold onto itself
    const na = beside(a)
    let shared = 0
    for (const w of beside(b)) if (na.has(w)) shared++
    if (shared !== 2) continue
    const [x, y, z] = best(a, b),
      keep = [at[a * 3], at[a * 3 + 1], at[a * 3 + 2], at[b * 3], at[b * 3 + 1], at[b * 3 + 2]]
    let bad = false
    for (const v of [a, b]) {
      const o = v === a ? b : a
      for (const t of around[v]) {
        if (around[o].has(t)) continue
        const [i, j, k] = [sides[t * 3], sides[t * 3 + 1], sides[t * 3 + 2]],
          l0 = normal(i, j, k, N)
        at.set([x, y, z], v * 3)
        const l1 = normal(i, j, k, M)
        at.set(v === a ? keep.slice(0, 3) : keep.slice(3), v * 3)
        if (l1 < 1e-12 || N[0] * M[0] + N[1] * M[1] + N[2] * M[2] < 0.35 * l0 * l1) {
          bad = true
          break
        }
      }
      if (bad) break
    }
    if (bad) continue
    at.set([x, y, z], a * 3)
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]
    gone[b] = 1
    age[a]++
    for (const t of [...around[b]]) {
      if (around[a].has(t)) {
        alive[t] = 0
        left--
        for (let i = 0; i < 3; i++) around[sides[t * 3 + i]].delete(t)
      } else {
        for (let i = 0; i < 3; i++) if (sides[t * 3 + i] === b) sides[t * 3 + i] = a
        around[a].add(t)
      }
    }
    for (const w of beside(a)) offer(a, w)
  }
  const to = new Int32Array(n).fill(-1),
    outAt: number[] = [],
    outSides: number[] = []
  for (let t = 0; t < alive.length; t++) {
    if (!alive[t]) continue
    for (let i = 0; i < 3; i++) {
      const v = sides[t * 3 + i]
      if (to[v] < 0) {
        to[v] = outAt.length / 3
        outAt.push(at[v * 3], at[v * 3 + 1], at[v * 3 + 2])
      }
      outSides.push(to[v])
    }
  }
  return { at: Float64Array.from(outAt), sides: Uint32Array.from(outSides) }
}
