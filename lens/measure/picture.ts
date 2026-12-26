/** What a picture is like, and how far two of them are apart. Works on the bytes of a canvas. */
export type Tone = {
  /** All 0 to 1. `light` = how bright on average, `strong` = how much colour, `loud` = share of the picture in strong bright colours. */
  light: number
  strong: number
  loud: number
  dark: number
  /** How many clearly different colours fill the picture: more than five shout at each other. */
  hues: number
}
/** Colour strength and hue of one pixel, 0 to 1. */
function hsv(r: number, g: number, b: number) {
  const top = Math.max(r, g, b),
    d = top - Math.min(r, g, b)
  if (!d) return { h: 0, s: 0, v: top / 255 }
  const h = top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h / 6, s: d / top, v: top / 255 }
}
export function tone(px: ArrayLike<number>, every = 4): Tone {
  let n = 0,
    light = 0,
    strong = 0,
    loud = 0,
    dark = 0
  const wheel = Array(12).fill(0)
  for (let i = 0; i < px.length; i += 4 * every) {
    if (px[i + 3] < 128) continue
    const { h, s, v } = hsv(px[i], px[i + 1], px[i + 2])
    n++
    light += (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255
    strong += s * v
    if (s > 0.55 && v > 0.75) loud++
    if (v < 0.25) dark++
    if (s > 0.3 && v > 0.3) wheel[Math.floor(h * 12) % 12]++
  }
  n ||= 1
  return {
    light: light / n,
    strong: strong / n,
    loud: loud / n,
    dark: dark / n,
    hues: wheel.filter((q) => q / n > 0.04).length,
  }
}
/** The share of the pixels that changed so much that you see it, 0 to 1. */
export function apart(a: ArrayLike<number>, b: ArrayLike<number>, much = 26) {
  let n = 0
  for (let i = 0; i < a.length; i += 4)
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > much) n++
  return n / (a.length / 4)
}
/** Only what stands in front of a plain ground of one colour: the share of the picture it fills, and the box around it. */
export function filled(px: ArrayLike<number>, width: number) {
  const height = px.length / 4 / width,
    box = [width, height, 0, 0]
  let n = 0
  for (let i = 0; i < px.length; i += 4) {
    if (Math.abs(px[i] - px[0]) + Math.abs(px[i + 1] - px[1]) + Math.abs(px[i + 2] - px[2]) < 24) continue
    const x = (i / 4) % width,
      y = Math.floor(i / 4 / width)
    n++
    box[0] = Math.min(box[0], x)
    box[1] = Math.min(box[1], y)
    box[2] = Math.max(box[2], x)
    box[3] = Math.max(box[3], y)
  }
  return {
    share: n / (width * height),
    box,
    cut: n > 0 && (box[0] === 0 || box[1] === 0 || box[2] === width - 1 || box[3] === height - 1),
  }
}
