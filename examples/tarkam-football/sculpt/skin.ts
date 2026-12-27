/** Lays a shape flat, paints it, and works out light that never changes: colour, small bumps, and the dark in corners. */
import { clamp, type Field, lerp, slope } from './field'
import type { Mesh } from './mesh'

/** What a place of a part looks like: its colour, 0 to 1 for each of red, green, blue. */
export type Colour = [number, number, number]
export type Part = {
  name: string
  mesh: Mesh
  field: Field
  /** Small things that are only painted as bumps, in metres outwards. */ fine?: Field
  colour: (x: number, y: number, z: number, n: readonly number[]) => Colour
  /** Up to four bones and how strongly each holds this place. */ weights: (x: number, y: number, z: number) => [bone: number, share: number][]
  /** How many more points of the picture it gets than others. */ sharp?: number | ((x: number, y: number, z: number) => number)
  /** How strongly corners get dark, 1 without it. */ dark?: number
  /** Corners in the dark take on this tint. */ tint?: Colour
  /** How dull it is, 0 to 1: water and eyes shine, cloth does not. */ rough?: number
  /** The tone of his skin, for parts that show some: light goes into it. */ flesh?: Colour
}
export type Baked = {
  at: Float32Array
  normal: Float32Array
  uv: Float32Array
  joints: Uint8Array
  weights: Float32Array
  sides: Uint32Array
  size: number
  colour: Uint8Array
  bumps: Uint8Array
  /** Red: how much of it is skin. Green: how dull it is. */ shine: Uint8Array
}
type Chart = { part: number; sides: number[]; axis: number; lo: [number, number]; wide: number; tall: number; scale: number; x: number; y: number }
/** For each of six directions: which two axes lie in the picture. */
const FLAT = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
] as const
const onto = (axis: number, x: number, y: number, z: number): [number, number] =>
  axis === 0 ? [-z, -y] : axis === 1 ? [z, -y] : axis === 2 ? [x, z] : axis === 3 ? [x, -z] : axis === 4 ? [x, -y] : [-x, -y]

function charts(part: Part, nr: number): Chart[] {
  const { at, sides } = part.mesh,
    many = sides.length / 3,
    axis = new Int8Array(many),
    beside: number[][] = Array.from({ length: many }, () => []),
    edges = new Map<string, number>(),
    normals = new Float64Array(many * 3)
  for (let t = 0; t < many; t++) {
    const [a, b, c] = [sides[t * 3] * 3, sides[t * 3 + 1] * 3, sides[t * 3 + 2] * 3],
      u = [0, 1, 2].map((i) => at[b + i] - at[a + i]),
      v = [0, 1, 2].map((i) => at[c + i] - at[a + i]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...n) || 1
    normals.set(n.map((q) => q / l), t * 3)
    for (let i = 0; i < 3; i++) {
      const [p, q] = [sides[t * 3 + i], sides[t * 3 + ((i + 1) % 3)]],
        k = p < q ? `${p},${q}` : `${q},${p}`,
        o = edges.get(k)
      if (o === undefined) edges.set(k, t)
      else {
        beside[t].push(o)
        beside[o].push(t)
      }
    }
  }
  // what looks forward or back stays in one piece as far as it goes
  const score = (t: number, a: number) => (normals[t * 3] * FLAT[a][0] + normals[t * 3 + 1] * FLAT[a][1] + normals[t * 3 + 2] * FLAT[a][2]) * (a > 3 ? 1.45 : a > 1 ? 0.8 : 1)
  for (let t = 0; t < many; t++) {
    let best = 0
    for (let a = 1; a < 6; a++) if (score(t, a) > score(t, best)) best = a
    axis[t] = best
  }
  for (let round = 0; round < 4; round++)
    for (let t = 0; t < many; t++) {
      const count = [0, 0, 0, 0, 0, 0]
      for (const o of beside[t]) count[axis[o]]++
      for (let a = 0; a < 6; a++) if (count[a] >= 2 && a !== axis[t] && score(t, a) > 0.25) axis[t] = a
    }
  const seen = new Int32Array(many).fill(-1),
    groups: number[][] = [],
    gather = () => {
      seen.fill(-1)
      groups.length = 0
      for (let t = 0; t < many; t++) {
        if (seen[t] >= 0) continue
        const l = [t]
        seen[t] = groups.length
        for (let i = 0; i < l.length; i++)
          for (const o of beside[l[i]])
            if (seen[o] < 0 && axis[o] === axis[t]) {
              seen[o] = groups.length
              l.push(o)
            }
        groups.push(l)
      }
    }
  // crumbs go to the neighbour they lie flattest on
  for (let round = 0; round < 5; round++) {
    gather()
    for (const g of groups) {
      if (g.length > 14) continue
      const votes = [0, 0, 0, 0, 0, 0]
      for (const t of g) for (const o of beside[t]) if (seen[o] !== seen[t]) votes[axis[o]] += 1 + Math.max(0, score(t, axis[o]))
      const to = votes.indexOf(Math.max(...votes))
      if (votes[to] && g.every((t) => score(t, to) > 0.08)) for (const t of g) axis[t] = to
    }
  }
  gather()
  return groups.map((l) => {
    const a = axis[l[0]]
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9]
    let [mx, my, mz, m] = [0, 0, 0, 0]
    for (const t of l)
      for (let i = 0; i < 3; i++) {
        const v = sides[t * 3 + i] * 3,
          [x, y] = onto(a, at[v], at[v + 1], at[v + 2])
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
        mx += at[v]
        my += at[v + 1]
        mz += at[v + 2]
        m++
      }
    const scale = typeof part.sharp === 'function' ? part.sharp(mx / m, my / m, mz / m) : (part.sharp ?? 1)
    return { part: nr, sides: l, axis: a, lo: [x0, y0], wide: x1 - x0, tall: y1 - y0, scale, x: 0, y: 0 }
  })
}
const PAD = 3
/** Puts all pieces into one square, as large as they fit. Gives back how many points a metre gets. */
function pack(l: Chart[], size: number) {
  const sorted = [...l].sort((a, b) => b.tall * b.scale - a.tall * a.scale)
  const fits = (dense: number) => {
    // a line along the lower edge of what is taken: each piece goes where it ends highest
    let line: [x: number, y: number, wide: number][] = [[0, 0, size]]
    for (const c of sorted) {
      const w = Math.ceil(c.wide * c.scale * dense) + PAD * 2 + 1,
        h = Math.ceil(c.tall * c.scale * dense) + PAD * 2 + 1
      let best: [number, number] | null = null
      for (let i = 0; i < line.length; i++) {
        const x = line[i][0]
        if (x + w > size) break
        let [y, left, j] = [0, w, i]
        while (left > 0 && j < line.length) {
          y = Math.max(y, line[j][1])
          left -= line[j][2]
          j++
        }
        if (y + h <= size && (!best || y < best[1])) best = [x, y]
      }
      if (!best) return false
      ;[c.x, c.y] = best
      const next: typeof line = []
      let put = false
      for (const [x, y, wide] of line) {
        const [a, b] = [x, x + wide],
          [p, q] = [best[0], best[0] + w]
        if (b <= p || a >= q) {
          if (a >= q && !put) {
            next.push([p, best[1] + h, w])
            put = true
          }
          next.push([x, y, wide])
          continue
        }
        if (a < p) next.push([a, y, p - a])
        if (!put) {
          next.push([p, best[1] + h, w])
          put = true
        }
        if (b > q) next.push([q, y, b - q])
      }
      line = next
    }
    return true
  }
  let [lo, hi] = [10, 6000]
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2
    if (fits(m)) lo = m
    else hi = m
  }
  if (!fits(lo)) throw new Error('the picture is too small for all these pieces')
  return lo
}
/** Whether two colours are the same stuff, only lighter or darker. */
function alike(a: Colour, b: Colour) {
  const of = (c: Colour) => c.map((q) => q / (c[0] + c[1] + c[2] + 1e-3)),
    [p, q] = [of(a), of(b)]
  return 1 - clamp((Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - 0.05) / 0.07)
}
const s8 = (x: number) => Math.round(clamp(x) * 255)

/** `coarse`: how much larger than a player this is. A house has its dark corners further out. */
export function bake(parts: readonly Part[], size: number, occluder: Field, coarse = 1): Baked {
  const all = parts.flatMap(charts),
    dense = pack(all, size),
    colour = new Uint8Array(size * size * 3),
    bumps = new Uint8Array(size * size * 3),
    shine = new Uint8Array(size * size * 3),
    filled = new Uint8Array(size * size),
    at: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    sides: number[] = []
  /** The dark in corners is soft: one look for four points is enough. */
  const seen = new Float32Array(Math.ceil(size / 2) ** 2).fill(-1),
    owner = new Int32Array(seen.length)
  let nth = 0
  for (const c of all) {
    nth++
    const part = parts[c.part],
      { mesh, field, fine } = part,
      detail: Field = fine ? (x, y, z) => field(x, y, z) - fine(x, y, z) : field,
      ids = new Map<number, number>(),
      k = c.scale * dense
    const corner = (v: number) => {
      let id = ids.get(v)
      if (id !== undefined) return id
      id = at.length / 3
      ids.set(v, id)
      const [x, y, z] = [mesh.at[v * 3], mesh.at[v * 3 + 1], mesh.at[v * 3 + 2]],
        [p, q] = onto(c.axis, x, y, z)
      at.push(x, y, z)
      normal.push(...slope(field, x, y, z, 1.2e-3))
      uv.push((c.x + PAD + (p - c.lo[0]) * k + 0.5) / size, (c.y + PAD + (q - c.lo[1]) * k + 0.5) / size)
      const w = part.weights(x, y, z).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4),
        sum = w.reduce((s, e) => s + e[1], 0)
      for (let i = 0; i < 4; i++) {
        joints.push(w[i]?.[0] ?? 0)
        weights.push(w[i] ? w[i][1] / sum : 0)
      }
      return id
    }
    for (const t of c.sides) {
      const ids3 = [0, 1, 2].map((i) => corner(mesh.sides[t * 3 + i]))
      sides.push(...ids3)
      raster(ids3, part, field, detail)
    }
  }
  function raster([a, b, c]: number[], part: Part, field: Field, detail: Field) {
    const P = (i: number, n: number) => at[i * 3 + n],
      U = (i: number, n: number) => uv[i * 2 + n] * size - 0.5,
      [ax, ay, bx, by, cx, cy] = [U(a, 0), U(a, 1), U(b, 0), U(b, 1), U(c, 0), U(c, 1)],
      det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (Math.abs(det) < 1e-9) return
    // the frame that the shader works out for this side, to write bumps in its terms
    const e1 = [0, 1, 2].map((n) => P(b, n) - P(a, n)),
      e2 = [0, 1, 2].map((n) => P(c, n) - P(a, n)),
      [ux, uy, vx, vy] = [bx - ax, cx - ax, by - ay, cy - ay],
      cross = (p: number[], q: readonly number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)); y <= Math.min(size - 1, Math.ceil(Math.max(ay, by, cy) + 0.5)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)); x <= Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx) + 0.5)); x++) {
        let k1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det,
          k2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det,
          k0 = 1 - k1 - k2
        const inside = k0 >= -1e-6 && k1 >= -1e-6 && k2 >= -1e-6,
          i = y * size + x
        if (!inside) {
          // half a point over the edge, so that no gap shows
          if (filled[i] || Math.min(k0, k1, k2) * Math.abs(det) < -0.75 * Math.max(Math.hypot(ux, vx), Math.hypot(uy, vy), Math.hypot(ux - uy, vx - vy))) continue
          k0 = Math.max(0, k0)
          k1 = Math.max(0, k1)
          k2 = Math.max(0, k2)
          const s = k0 + k1 + k2
          k0 /= s
          k1 /= s
          k2 /= s
        } else if (filled[i] === 2) continue
        filled[i] = inside ? 2 : 1
        const p = [0, 1, 2].map((n) => P(a, n) * k0 + P(b, n) * k1 + P(c, n) * k2),
          N = [0, 1, 2].map((n) => normal[a * 3 + n] * k0 + normal[b * 3 + n] * k1 + normal[c * 3 + n] * k2),
          l = Math.hypot(...N) || 1
        for (let n = 0; n < 3; n++) N[n] /= l
        // from the flat side out to where the surface really is
        for (let r = 0; r < 2; r++) {
          const d = clamp(field(p[0], p[1], p[2]), -0.006 * coarse, 0.006 * coarse)
          for (let n = 0; n < 3; n++) p[n] -= N[n] * d
        }
        const true_ = slope(detail, p[0], p[1], p[2], 5e-4 * coarse),
          along = cross(e2, N),
          across = cross(N, e1),
          tx = along.map((q, n) => q * ux + across[n] * uy),
          ty = along.map((q, n) => q * vx + across[n] * vy),
          wide = Math.sqrt(Math.max(tx[0] ** 2 + tx[1] ** 2 + tx[2] ** 2, ty[0] ** 2 + ty[1] ** 2 + ty[2] ** 2)) || 1,
          dot = (p: readonly number[], q: readonly number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
          up = Math.max(0.15, dot(true_, N)),
          [xx, xy, yy] = [dot(tx, tx), dot(tx, ty), dot(ty, ty)].map((q) => q / wide / wide),
          [gx, gy] = [dot(true_, tx) / wide, dot(true_, ty) / wide],
          inv = xx * yy - xy * xy || 1
        let [dx, dy] = [(gx * yy - gy * xy) / inv, (gy * xx - gx * xy) / inv]
        const long = Math.hypot(dx, dy, up)
        dx /= long
        dy /= long
        bumps[i * 3] = s8(dx * 0.5 + 0.5)
        // models count the rows of a picture from above
        bumps[i * 3 + 1] = s8(-dy * 0.5 + 0.5)
        bumps[i * 3 + 2] = s8((up / long) * 0.5 + 0.5)
        // corners: how much nearer something else is than it would be in the open
        const cell = (y >> 1) * Math.ceil(size / 2) + (x >> 1)
        let shut = owner[cell] === nth ? seen[cell] : -1
        if (shut < 0) {
          shut = 0
          for (let r = 1, w = 0.5; r <= 5; r++, w *= 0.62) {
            const h = (0.004 + 0.011 * r * r * 0.45) * coarse
            shut += w * clamp((h - occluder(p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h)) / h)
          }
          seen[cell] = shut
          owner[cell] = nth
        }
        const open = clamp(1 - shut * 0.95 * (part.dark ?? 1)),
          c3 = part.colour(p[0], p[1], p[2], true_),
          tint = part.tint ?? [0.5, 0.42, 0.5],
          flesh = part.flesh ? alike(c3, part.flesh) : 0
        // skin has a little sweat on it
        shine[i * 3] = s8(flesh)
        shine[i * 3 + 1] = s8(lerp(part.rough ?? 0.92, 0.55, flesh))
        // it gets dark in its own colour, never grey
        for (let n = 0; n < 3; n++) colour[i * 3 + n] = s8(c3[n] * (tint[n] + (1 - tint[n]) * open))
      }
  }
  spread(size, filled, colour, bumps, shine)
  const f = (l: number[]) => Float32Array.from(l)
  return { ...{ at: f(at), normal: f(normal), uv: f(uv), weights: f(weights), joints: Uint8Array.from(joints), sides: Uint32Array.from(sides) }, size, colour, bumps, shine }
}
/** Colours run a little over their edges, so that no seam shows from far away. */
function spread(size: number, filled: Uint8Array, ...l: Uint8Array[]) {
  let edge: number[] = []
  const has = Uint8Array.from(filled)
  for (let i = 0; i < has.length; i++) if (has[i]) edge.push(i)
  while (edge.length) {
    const next: number[] = []
    for (const i of edge) {
      const x = i % size
      for (const o of [x ? i - 1 : -1, x + 1 < size ? i + 1 : -1, i - size, i + size]) {
        if (o < 0 || o >= has.length || has[o]) continue
        has[o] = 1
        for (const p of l) for (let n = 0; n < 3; n++) p[o * 3 + n] = p[i * 3 + n]
        next.push(o)
      }
    }
    edge = next
  }
}
