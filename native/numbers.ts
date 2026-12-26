/** Lists of numbers on their way to the engine: orders, values of materials, and pictures. */

/** A block of values starts at every 256th byte. */
const STEP = 64
/** Numbers in a list that grows when it is full. */
export class Orders {
  list = new Uint32Array(8192)
  n = 0
  put(...v: number[]) {
    if (this.n + v.length > this.list.length) {
      const more = new Uint32Array(this.list.length * 2)
      more.set(this.list)
      this.list = more
    }
    for (const x of v) this.list[this.n++] = x
  }
}
export class Values {
  list = new Float32Array(1 << 16)
  n = 0
  /** Room for this many numbers. Gives back where it starts. */
  room(count: number) {
    const at = this.n
    this.n += Math.ceil(count / STEP) * STEP
    if (this.n > this.list.length) {
      const more = new Float32Array(Math.max(this.n, this.list.length * 2))
      more.set(this.list)
      this.list = more
    }
    return at
  }
}

export const bytesOf = (a: ArrayBufferView) =>
  new Uint8Array(a.buffer as ArrayBuffer, a.byteOffset, a.byteLength)
type Numbers = { x: number; y: number; z?: number; w?: number; r?: number; isColor?: boolean }
/** One value of a material, written where the shader looks for it. */
export function put(out: Float32Array, at: number, v: unknown, many: number) {
  if (typeof v === 'number') out[at] = v
  else if (many) (v as ArrayLike<number>)?.length && list(out, at, v as ArrayLike<number | Numbers>, many)
  else if (v && typeof v === 'object') {
    const q = v as Numbers & { g: number; b: number; elements?: number[] }
    if (q.elements) out.set(q.elements, at)
    else if (q.isColor) ((out[at] = q.r!), (out[at + 1] = q.g), (out[at + 2] = q.b))
    else {
      out[at] = q.x
      out[at + 1] = q.y
      if (q.z !== undefined) out[at + 2] = q.z
      if (q.w !== undefined) out[at + 3] = q.w
    }
  }
}
function list(out: Float32Array, at: number, v: ArrayLike<number | Numbers>, many: number) {
  for (let i = 0; i < many; i++) put(out, at + i * 4, v[i] ?? 0, 0)
}

/** A picture and its copies, each half as large as the one before, down to a single point. */
export function smaller(w: number, h: number, data: Uint8Array) {
  const levels = [data]
  while (w > 1 || h > 1) {
    const from = levels[levels.length - 1],
      W = Math.max(1, w >> 1),
      H = Math.max(1, h >> 1),
      to = new Uint8Array(W * H * 4)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        for (let c = 0; c < 4; c++) {
          const at = (i: number, j: number) =>
            from[(Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i)) * 4 + c]
          to[(y * W + x) * 4 + c] = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1) + 2) >> 2
        }
    levels.push(to)
    w = W
    h = H
  }
  return levels
}
