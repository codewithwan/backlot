/** The ground: beaten earth that repeats without a seam, and one picture with the shadows of the whole village. */
import { readFileSync } from 'node:fs'
import { FROM, LAYOUT, SHADE } from '../src/world/layout'
import { clamp, dice, lerp, soft } from './field'
import { png } from './glb'
import { hex, mixed } from './paints'
import type { Colour } from './skin'

const SIZE = 1024,
  { floor, hypot, min, max } = Math
/** Soft chance that comes again after `n` steps. */
function again(x: number, y: number, n: number, seed: number) {
  const [i, j] = [floor(x), floor(y)],
    s = (t: number) => t * t * (3 - 2 * t),
    at = (p: number, q: number) => dice((((i + p) % n) + n) % n + ((((j + q) % n) + n) % n) * 57.3 + seed * 13.7)
  return lerp(lerp(at(0, 0), at(1, 0), s(x - i)), lerp(at(0, 1), at(1, 1), s(x - i)), s(y - j)) * 2 - 1
}
/** The nearest of points strewn over squares, and how much further the second one is. */
function cells(x: number, y: number, n: number, seed: number): [near: number, edge: number, who: number] {
  const [i, j] = [floor(x), floor(y)]
  let [a, b, who] = [9, 9, 0]
  for (let p = -1; p < 2; p++)
    for (let q = -1; q < 2; q++) {
      const id = (((i + p) % n) + n) % n + ((((j + q) % n) + n) % n) * 91.7 + seed,
        d = hypot(i + p + dice(id) - x, j + q + dice(id + 0.5) - y)
      if (d < a) [a, b, who] = [d, a, id]
      else if (d < b) b = d
    }
  return [a, b - a, who]
}
export async function ground(out: string) {
  const high = new Float32Array(SIZE * SIZE),
    rgb = new Uint8Array(SIZE * SIZE * 3),
    bumps = new Uint8Array(SIZE * SIZE * 3)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [x / SIZE, y / SIZE],
        big = again(u * 5, v * 5, 5, 1) * 0.6 + again(u * 11, v * 11, 11, 2) * 0.4,
        small = again(u * 47, v * 47, 47, 3) * 0.6 + again(u * 140, v * 140, 140, 4) * 0.4,
        [bent, over] = [0.35 * again(u * 20, v * 20, 20, 5), 0.35 * again(u * 20, v * 20, 20, 6)],
        [, edge] = cells(u * 11 + bent, v * 11 + over, 11, 7),
        // dry earth tears, but not everywhere
        crack = soft(edge, 0.045, 0.012) * soft(again(u * 4, v * 4, 4, 8), 0.0, 0.35),
        [stone, , who] = cells(u * 26, v * 26, 26, 9),
        size = 0.07 + 0.15 * dice(who + 0.2),
        there = dice(who + 0.9) > 0.8 ? soft(stone, size, size * 0.55) : 0,
        [straw, , blade] = cells(u * 9, v * 34, 9, 10),
        hay = dice(blade + 0.7) > 0.86 ? soft(straw, 0.2, 0.12) : 0
      high[y * SIZE + x] = big * 0.012 + small * 0.0035 - crack * 0.013 + there * 0.012 + hay * 0.002
      let q: Colour = mixed([0.8, 0.77, 0.74], [1, 0.985, 0.96], clamp(0.5 + 0.42 * big + 0.24 * small))
      q = mixed(q, [0.52, 0.45, 0.4], crack * 0.8)
      q = mixed(q, mixed([0.72, 0.68, 0.66], [1, 0.97, 0.92], dice(who + 0.4)), there * 0.8)
      q = mixed(q, [1, 0.92, 0.68], hay * 0.4)
      for (let n = 0; n < 3; n++) rgb[(y * SIZE + x) * 3 + n] = Math.round(255 * clamp(q[n]))
    }
  // 4 metres wide
  const step = (4 / SIZE) * 2
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const at = (a: number, b: number) => high[(((y + b) % SIZE) + SIZE) % SIZE * SIZE + (((x + a) % SIZE) + SIZE) % SIZE],
        [a, b] = [(at(-1, 0) - at(1, 0)) / step, (at(0, 1) - at(0, -1)) / step],
        l = hypot(a, b, 1)
      bumps.set([a, b, 1].map((k) => Math.round(255 * ((k / l) * 0.5 + 0.5))), (y * SIZE + x) * 3)
    }
  await Promise.all([Bun.write(`${out}/earth.png`, png(SIZE, rgb)), Bun.write(`${out}/earth-bumps.png`, png(SIZE, bumps)), shadows(out)])
  console.log('ground: done')
}
/** Corners and sides out of a file that was made here before. */
function read(file: string) {
  const b = readFileSync(file),
    long = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + long).toString()),
    from = 28 + long,
    p = g.meshes[0].primitives[0],
    raw = (n: number) => {
      const a = g.accessors[n],
        v = g.bufferViews[a.bufferView],
        bits = b.buffer.slice(b.byteOffset + from + v.byteOffset, b.byteOffset + from + v.byteOffset + v.byteLength)
      return a.componentType === 5126 ? new Float32Array(bits) : a.componentType === 5123 ? new Uint16Array(bits) : new Uint32Array(bits)
    }
  return { at: raw(p.attributes.POSITION) as Float32Array, sides: raw(p.indices) }
}
async function shadows(out: string) {
  const lit = new Float32Array(SIZE * SIZE),
    under = new Float32Array(SIZE * SIZE),
    known = new Map<string, ReturnType<typeof read>>(),
    k = SIZE / SHADE,
    [sx, sz] = [-FROM[0] / FROM[1], -FROM[2] / FROM[1]]
  const fill = (to: Float32Array, p: number[]) => {
    const [ax, ay, bx, by, cx, cy] = p,
      det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (Math.abs(det) < 1e-9) return
    for (let y = max(0, floor(min(ay, by, cy))); y <= min(SIZE - 1, max(ay, by, cy)); y++)
      for (let x = max(0, floor(min(ax, bx, cx))); x <= min(SIZE - 1, max(ax, bx, cx)); x++) {
        const k1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det,
          k2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det
        if (k1 >= -0.02 && k2 >= -0.02 && k1 + k2 <= 1.02) to[y * SIZE + x] = 1
      }
  }
  for (const [what, x, z, turn = 0, size = 1] of LAYOUT) {
    if (what === 'tuft' || hypot(x, z) > SHADE * 0.62) continue
    let m = known.get(what)
    if (!m) known.set(what, (m = read(`${out}/${what}.glb`)))
    const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size],
      many = m.at.length / 3,
      sun = new Float32Array(many * 2),
      low = new Float32Array(many * 3)
    for (let i = 0; i < many; i++) {
      const [a, h, b] = [m.at[i * 3], max(0, m.at[i * 3 + 1] * size), m.at[i * 3 + 2]],
        [px, pz] = [x + c * a + s * b, z - s * a + c * b]
      sun[i * 2] = (px + sx * h) * k + SIZE / 2
      sun[i * 2 + 1] = (pz + sz * h) * k + SIZE / 2
      low.set([px * k + SIZE / 2, pz * k + SIZE / 2, h], i * 3)
    }
    for (let t = 0; t < m.sides.length; t += 3) {
      const l = [m.sides[t], m.sides[t + 1], m.sides[t + 2]]
      fill(lit, l.flatMap((i) => [sun[i * 2], sun[i * 2 + 1]]))
      if (l.every((i) => low[i * 3 + 2] < 0.35)) fill(under, l.flatMap((i) => [low[i * 3], low[i * 3 + 1]]))
    }
  }
  const smooth = (a: Float32Array, r: number, rounds: number) => {
    for (let n = 0; n < rounds * 2; n++) {
      const step = n % 2 ? SIZE : 1,
        next = new Float32Array(a.length)
      for (let i = 0; i < a.length; i++) {
        let [sum, m] = [0, 0]
        for (let q = -r; q <= r; q++) {
          const j = i + q * step
          if (j < 0 || j >= a.length) continue
          sum += a[j]
          m++
        }
        next[i] = sum / m
      }
      a = next
    }
    return a
  }
  const [far, close] = [smooth(lit, 1, 2), smooth(under, 5, 2)],
    rgba = new Uint8Array(SIZE * SIZE * 4),
    tone = hex('#3b2430')
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [i % SIZE, floor(i / SIZE)],
      edge = soft(hypot(x - SIZE / 2, y - SIZE / 2) / (SIZE / 2), 1, 0.88)
    rgba.set([...tone.map((c) => Math.round(c * 255)), Math.round(255 * edge * (1 - (1 - 0.56 * far[i]) * (1 - 0.42 * close[i])))], i * 4)
  }
  await Bun.write(`${out}/shadows.png`, png(SIZE, rgba, SIZE, 4))
}
