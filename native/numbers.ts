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
  /** Puts other orders before these. */
  behind(first: Orders) {
    const all = new Uint32Array(Math.max(this.list.length, first.n + this.n))
    all.set(first.list.subarray(0, first.n))
    all.set(this.list.subarray(0, this.n), first.n)
    this.list = all
    this.n += first.n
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
  else if (v instanceof Float32Array) flat(out, at, v, many)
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
/** Numbers of a list one after the other: matrices lie as the shader wants them, anything smaller has a gap after each. */
function flat(out: Float32Array, at: number, v: Float32Array, many: number) {
  const wide = many ? Math.max(1, Math.floor(v.length / many)) : v.length
  if (!many || wide > 3) return out.set(v, at)
  for (let i = 0; i < Math.min(many * wide, v.length); i++)
    out[at + Math.floor(i / wide) * 4 + (i % wide)] = v[i]
}
function list(out: Float32Array, at: number, v: ArrayLike<number | Numbers>, many: number) {
  for (let i = 0; i < many; i++) put(out, at + i * 4, v[i] ?? 0, 0)
}
