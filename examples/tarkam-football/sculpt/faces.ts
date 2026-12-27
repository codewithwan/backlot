/** Head and shoulders of a player as a sticker with an ink line around it, for the menus: made from his own shape, so it always looks like him. */
import { measure } from '../src/world/body/bones'
import { clear, still } from '../src/world/body/pose'
import { lookOf } from '../src/world/looks'
import { draw } from './draw'
import { png } from './glb'
import { posed } from './pose'
import type { Baked } from './skin'

/** Side of the picture, and how much finer it is drawn first. */
const SIDE = 192,
  FINE = 3,
  INK = [27, 20, 36] as const,
  LINE = 3.4 * FINE
export async function face(id: string, b: Baked, dir: string) {
  const z = measure(lookOf(id)),
    pose = clear(still()),
    S = SIDE * FINE,
    lo = z.chin - 0.4 * z.head
  Object.assign(pose.face, { smirk: 1, lidL: 0.05, lidR: 0.05 })
  pose.head.r = 0.08
  pose.arms.forEach((a) => (a.o = 0.1))
  const from = draw(posed(b, z, pose), 0.38, { lo, hi: z.chin + 1.5 * z.head, W: S, S }),
    // how far to the nearest point of him, for the line: along rows, then along columns
    far = new Float32Array(S * S).fill(1e9)
  for (let y = 0; y < S; y++) {
    let d = 1e6
    for (let x = 0; x < S; x++) far[y * S + x] = d = from[(y * S + x) * 4 + 3] ? 0 : d + 1
    d = 1e6
    for (let x = S - 1; x >= 0; x--) far[y * S + x] = Math.min(far[y * S + x], (d = from[(y * S + x) * 4 + 3] ? 0 : d + 1))
  }
  const near = Math.ceil(LINE) + 1,
    out = new Uint8Array(SIDE * SIDE * 4)
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const sum = [0, 0, 0, 0]
      for (let v = 0; v < FINE; v++)
        for (let u = 0; u < FINE; u++) {
          const [i, j] = [x * FINE + u, y * FINE + v],
            e = (j * S + i) * 4
          let on = from[e + 3] > 0,
            c: readonly number[] = on ? [from[e], from[e + 1], from[e + 2]] : INK
          for (let q = -near; !on && q <= near; q++) if (j + q >= 0 && j + q < S && Math.hypot(q, far[(j + q) * S + i]) < LINE) on = true
          if (!on) continue
          // a little brighter than in the evening
          if (c !== INK) c = c.map((w) => Math.min(255, w * 1.12 + 6))
          for (let o = 0; o < 3; o++) sum[o] += c[o]
          sum[3]++
        }
      const e = (y * SIDE + x) * 4
      if (sum[3]) out.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], (255 * sum[3]) / FINE ** 2], e)
    }
  await Bun.write(`${dir}/${id}.png`, png(SIDE, out, SIDE, 4))
}
