/** What was put on the graphics card already: numbers of shapes, and pictures. */
import * as THREE from 'three'
import { native } from './engine'
import { bytesOf } from './numbers'

type Kept = { id: number; version: number }
type Row = THREE.BufferAttribute | THREE.InterleavedBufferAttribute

/** Rows that lie between others are taken out: the card gets one kind of number at a time. */
function apart(a: THREE.InterleavedBufferAttribute) {
  const out = new Float32Array(a.count * a.itemSize)
  for (let i = 0; i < a.count; i++)
    for (let k = 0; k < a.itemSize; k++)
      out[i * a.itemSize + k] = a.data.array[i * a.data.stride + a.offset + k]
  return out
}
function numbersOf(a: Row, index: boolean) {
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)
    return apart(a as THREE.InterleavedBufferAttribute)
  const raw = a.array
  if (index) return raw instanceof Uint32Array ? raw : new Uint32Array(raw)
  return raw instanceof Float32Array ? raw : new Float32Array(raw)
}
export class Stock {
  private ids = 0
  private buffers = new WeakMap<object, Kept>()
  private pictures = new WeakMap<object, Kept>()
  private rings = new WeakMap<object, THREE.BufferAttribute>()
  /** Shapes that nobody has any more leave the graphics card too. */
  private gone = new FinalizationRegistry<number>((id) => native.forget(id))
  readonly next = () => ++this.ids

  buffer(a: Row, index = false) {
    const had = this.buffers.get(a),
      version = (a as THREE.BufferAttribute).version ?? 0
    if (had && had.version === version) return had.id
    const id = had?.id ?? this.next()
    native.buffer(id, bytesOf(numbersOf(a, index)))
    if (!had) this.gone.register(a, id)
    this.buffers.set(a, { id, version })
    return id
  }
  /** A line that ends where it began. */
  ring(g: THREE.BufferGeometry) {
    const at = g.index ?? g.attributes.position
    let r = this.rings.get(at)
    if (!r) {
      const list = g.index ? [...g.index.array] : Array.from({ length: at.count }, (_, i) => i)
      this.rings.set(at, (r = new THREE.BufferAttribute(new Uint32Array([...list, list[0]]), 1)))
    }
    return r
  }
  /** The number of a picture. 0 is plain white. */
  picture(t: THREE.Texture | null | undefined) {
    if (!t) return 0
    const had = this.pictures.get(t)
    if (had && (had.version === t.version || had.version < 0)) return had.id
    const {
      width: w,
      height: h,
      data,
    } = (t.image ?? {}) as { width: number; height: number; data?: Uint8Array }
    if (!data) return had?.id ?? 0
    const id = had?.id ?? this.next()
    native.texture(id, w, h, [data], t.magFilter === THREE.NearestFilter)
    this.pictures.set(t, { id, version: t.version })
    return id
  }
  /** A picture that the engine draws itself: only its number is known here. */
  sheet(t: THREE.Texture) {
    let had = this.pictures.get(t)
    if (!had) this.pictures.set(t, (had = { id: this.next(), version: -1 }))
    return had.id
  }
}
