/** Writes a shape with its pictures as one .glb file. */
import { deflateSync } from 'node:zlib'
import type { Baked } from './skin'

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function chunk(name: string, data: Uint8Array) {
  const b = Buffer.alloc(data.length + 12)
  b.writeUInt32BE(data.length, 0)
  b.write(name, 4, 'latin1')
  b.set(data, 8)
  let c = 0xffffffff
  for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8)
  b.writeUInt32BE((c ^ 0xffffffff) >>> 0, data.length + 8)
  return b
}
/** Red, green and blue as a PNG. Each row says how it differs from its neighbours, whichever way is shortest. */
export function png(size: number, rgb: Uint8Array, tall = size, wide: 3 | 4 = 3) {
  const row = size * wide,
    raw = Buffer.alloc((row + 1) * tall),
    line = [0, 1, 2, 3].map(() => new Uint8Array(row))
  for (let y = 0; y < tall; y++) {
    const sums = [0, 0, 0, 0]
    for (let x = 0; x < row; x++) {
      const v = rgb[y * row + x],
        a = x >= wide ? rgb[y * row + x - wide] : 0,
        b = y ? rgb[(y - 1) * row + x] : 0,
        c = x >= wide && y ? rgb[(y - 1) * row + x - wide] : 0,
        p = a + b - c,
        [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)],
        q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      ;[v, v - a, v - b, v - q].forEach((d, i) => {
        line[i][x] = d
        sums[i] += Math.min(d & 255, 256 - (d & 255))
      })
    }
    const best = sums.indexOf(Math.min(...sums))
    raw[y * (row + 1)] = [0, 1, 2, 4][best]
    raw.set(line[best], y * (row + 1) + 1)
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(tall, 4)
  head.set([8, wide === 4 ? 6 : 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())])
}
export function glb(name: string, b: Baked, { rough = 1, skinned = true, bump = 1 } = {}) {
  const views: object[] = [],
    bits: Uint8Array[] = [],
    accessors: object[] = []
  let long = 0
  const view = (a: ArrayBufferView, more = {}) => {
      const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
        pad = (4 - (u.length % 4)) % 4
      views.push({ buffer: 0, byteOffset: long, byteLength: u.length, ...more })
      bits.push(u, new Uint8Array(pad))
      long += u.length + pad
      return views.length - 1
    },
    list = (a: ArrayBufferView & { length: number }, type: string, wide: number, componentType: number, more = {}) => {
      accessors.push({ bufferView: view(a), componentType, count: a.length / wide, type, ...more })
      return accessors.length - 1
    },
    ends = (k: 'min' | 'max') => [0, 1, 2].map((n) => b.at.reduce((m, v, i) => (i % 3 === n ? Math[k](m, v) : m), k === 'min' ? 1e9 : -1e9)),
    attributes: Record<string, number> = {
      POSITION: list(b.at, 'VEC3', 3, 5126, { min: ends('min'), max: ends('max') }),
      NORMAL: list(b.normal, 'VEC3', 3, 5126),
      TEXCOORD_0: list(b.uv, 'VEC2', 2, 5126),
    }
  if (skinned) {
    attributes.JOINTS_0 = list(b.joints, 'VEC4', 4, 5121)
    attributes.WEIGHTS_0 = list(b.weights, 'VEC4', 4, 5126)
  }
  const indices = list(b.at.length / 3 < 65536 ? Uint16Array.from(b.sides) : b.sides, 'SCALAR', 1, b.at.length / 3 < 65536 ? 5123 : 5125),
    images = [b.colour, b.bumps, b.shine].map((p) => ({ bufferView: view(png(b.size, p)), mimeType: 'image/png' })),
    json = JSON.stringify({
      asset: { version: '2.0', generator: 'sculpt of Tarkam Football' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name, mesh: 0 }],
      meshes: [{ name, primitives: [{ attributes, indices, material: 0 }] }],
      materials: [{ name, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: rough, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1, scale: bump } }],
      textures: [{ source: 0 }, { source: 1 }, { source: 2 }],
      images,
      accessors,
      bufferViews: views,
      buffers: [{ byteLength: long }],
    }),
    text = Buffer.from(json + ' '.repeat((4 - (Buffer.byteLength(json) % 4)) % 4)),
    head = Buffer.alloc(20)
  head.write('glTF', 0)
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(28 + text.length + long, 8)
  head.writeUInt32LE(text.length, 12)
  head.write('JSON', 16)
  const mid = Buffer.alloc(8)
  mid.writeUInt32LE(long, 0)
  mid.write('BIN\0', 4)
  return Buffer.concat([head, text, mid, ...bits])
}
