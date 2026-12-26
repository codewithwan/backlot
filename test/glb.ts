/** The smallest model worth the name: one square with a picture on it, in a part called "door" that stands two to the right. */
import { deflateSync } from 'node:zlib'

/** Two by two points: red, green, blue, white. */
export function png() {
  const part = (name: string, inside: Uint8Array) => {
      const body = Buffer.concat([Buffer.from(name), inside]),
        [long, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
      long.writeUInt32BE(inside.length)
      sum.writeUInt32BE(Bun.hash.crc32(body))
      return Buffer.concat([long, body, sum])
    },
    head = Buffer.from([0, 0, 0, 2, 0, 0, 0, 2, 8, 6, 0, 0, 0]),
    rows = Buffer.from([0, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255]),
    first = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([
    first,
    ...[part('IHDR', head), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))],
  ])
}
export function glb() {
  const at = Buffer.from(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]).buffer),
    uv = Buffer.from(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]).buffer),
    order = Buffer.from(new Uint16Array([0, 1, 2, 0, 2, 3]).buffer),
    image = png(),
    parts = [at, uv, order, image],
    pad = (b: Buffer, by: number) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, by)]),
    bin = Buffer.concat(parts.map((b) => pad(b, 0)))
  let from = 0
  const views = parts.map((b) => {
    const v = { buffer: 0, byteOffset: from, byteLength: b.length }
    from += pad(b, 0).length
    return v
  })
  const gltf = {
    asset: { version: '2.0' },
    ...{ scene: 0, scenes: [{ nodes: [0] }], buffers: [{ byteLength: bin.length }], bufferViews: views },
    nodes: [{ name: 'door', mesh: 0, translation: [2, 0, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
    materials: [
      { pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 }, doubleSided: true },
    ],
    textures: [{ source: 0 }],
    images: [{ bufferView: 3, mimeType: 'image/png' }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 4, type: 'VEC2' },
      { bufferView: 2, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
  }
  const text = pad(Buffer.from(JSON.stringify(gltf)), 32),
    word = (...n: number[]) => Buffer.from(new Uint32Array(n).buffer),
    whole = 12 + 8 + text.length + 8 + bin.length
  return Buffer.concat([
    ...[word(0x46546c67, 2, whole), word(text.length, 0x4e4f534a), text, word(bin.length, 0x4e4942), bin],
  ])
}
