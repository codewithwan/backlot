/** Draws a finished shape from one side, without the engine: every point as red, green, blue and whether anything is there. */
import type { Baked } from './skin'

/** `a` = from which side, `lo` to `hi` = the part of its height that is seen, W and S = width and height of the picture. */
export function draw(b: Baked, a: number, { lo, hi, W, S }: { lo: number; hi: number; W: number; S: number }) {
  const out = new Uint8Array(W * S * 4),
    k = S / (hi - lo)
  const depth = new Float32Array(W * S).fill(-1e9),
    [c, s] = [Math.cos(a), Math.sin(a)],
    n = b.at.length / 3,
    P = Array.from({ length: n }, (_, i) => {
      const [x, y, z] = [b.at[i * 3], b.at[i * 3 + 1], b.at[i * 3 + 2]]
      return [W / 2 + (c * x - s * z) * k, (hi - y) * k, s * x + c * z]
    })
  for (let t = 0; t < b.sides.length; t += 3) {
    const [i, j, m] = [b.sides[t], b.sides[t + 1], b.sides[t + 2]],
      [p, q, r] = [P[i], P[j], P[m]],
      det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
    if (det >= 0) continue
    for (let y = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]))); y <= Math.min(S - 1, Math.max(p[1], q[1], r[1])); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]))); x <= Math.min(W - 1, Math.max(p[0], q[0], r[0])); x++) {
        const k1 = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / det,
          k2 = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / det,
          k0 = 1 - k1 - k2
        if (k0 < 0 || k1 < 0 || k2 < 0) continue
        const d = p[2] * k0 + q[2] * k1 + r[2] * k2
        if (d <= depth[y * W + x]) continue
        depth[y * W + x] = d
        const mix = (l: Float32Array, wide: number, o: number) => l[i * wide + o] * k0 + l[j * wide + o] * k1 + l[m * wide + o] * k2,
          N = [0, 1, 2].map((o) => mix(b.normal, 3, o)),
          l = Math.hypot(...N) || 1,
          // light from the upper left of whoever looks, and a soft sky
          [nx, ny, nz] = [c * N[0] - s * N[2], N[1], s * N[0] + c * N[2]].map((v) => v / l),
          lit = 0.42 + 0.16 * ny + 0.62 * Math.max(0, -0.45 * nx + 0.5 * ny + 0.74 * nz),
          u = Math.min(b.size - 1, Math.floor(mix(b.uv, 2, 0) * b.size)),
          v = Math.min(b.size - 1, Math.floor(mix(b.uv, 2, 1) * b.size)),
          e = (y * W + x) * 4
        out[e + 3] = 255
        for (let o = 0; o < 3; o++) out[e + o] = Math.min(255, 255 * ((b.colour[(v * b.size + u) * 3 + o] / 255) ** 2.2 * lit) ** (1 / 2.2))
      }
  }
  return out
}
