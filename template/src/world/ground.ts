/** How high the island is, without anything of three.js in it: so it can be tested, and everybody who stands on it asks the same. */
import { ISLAND } from './values'

/** The water, and everything lower is under it. */
export const SEA = -0.55
/** A number from 0 to 1 that is the same for the same place every time. */
export function dice(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
/** Flat in the middle, a few soft hills, and down into the water at the edge. */
export function high(x: number, z: number) {
  const far = Math.hypot(x, z) / ISLAND.size,
    hills = 0.3 + Math.sin(x * 0.34 + 1) * Math.cos(z * 0.29) * 0.4 + Math.sin(x * 0.13 - z * 0.17) * 0.35,
    edge = Math.max(0, far - 0.72) / 0.28
  return hills * Math.min(1, far * 2.5) * Math.max(0, 1 - edge * 0.6) - edge * edge * 1.6
}
/** Places on the grass, not too close to the middle nor to each other. */
export function places(many: number, seed: number, apart: number) {
  const all: { x: number; z: number; r: number }[] = []
  for (let i = 0; all.length < many && i < many * 40; i++) {
    const a = dice(seed + i) * Math.PI * 2,
      far = Math.sqrt(0.16 + dice(seed + i + 0.5) * 0.4) * ISLAND.size,
      p = { x: Math.sin(a) * far, z: Math.cos(a) * far, r: dice(seed + i + 0.7) }
    if (all.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > apart)) all.push(p)
  }
  return all
}
