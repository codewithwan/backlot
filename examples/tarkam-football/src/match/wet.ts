/** Where water stands after the rain. The match feels it, src/world/weather.ts shows it: both read the same places here. */
/** Middle, how far, and a number that gives each its own shape. */
export const PUDDLES = [
  [-5.3, -6.4, 1.15, 3],
  [3.7, 2.7, 1.35, 11],
  [-2.3, 7.5, 0.95, 23],
  [6.4, -3.4, 0.9, 31],
  [-6.9, 3.4, 0.85, 47],
  [1.3, -9.3, 0.7, 59],
] as const
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
/** How far the water goes in this direction: soft chance around a ring (noise), so that no puddle is a circle. */
export function shore(r: number, seed: number, a: number) {
  let far = 0.78
  for (const [many, big] of [[3, 0.3], [6, 0.2], [13, 0.07]] as const) {
    const t = (((a / (Math.PI * 2)) % 1) + 1) % 1 * many,
      i = Math.floor(t),
      k = t - i,
      [p, q] = [dice(seed + i + many * 9), dice(seed + ((i + 1) % many) + many * 9)]
    far += big * ((p + (q - p) * k * k * (3 - 2 * k)) * 2 - 1)
  }
  return r * far
}
/** How deep one stands in it here, 0 to 1. */
export function deep(x: number, z: number) {
  for (const [px, pz, r, seed] of PUDDLES) {
    const [dx, dz] = [x - px, z - pz],
      d = Math.hypot(dx, dz)
    if (d > r * 1.35) continue
    // the longer way lies along the field
    const far = shore(r, seed, Math.atan2(dz * 0.8, dx))
    if (d < far) return Math.min(1, ((far - d) / far) * 2.4)
  }
  return 0
}
