/** Makes public/assets/lizard.glb out of numbers: a body on eight bones that walks and rests, and a skin with bumps. So the gallery needs no
    Blender. Run: bun examples/gallery/make.ts */
import { deflateSync } from 'node:zlib'
import * as THREE from 'three'

type View = { at: number; long: number }
const chunks: Buffer[] = [],
  views: View[] = [],
  accessors: object[] = []
let from = 0
function put(b: Buffer) {
  views.push({ at: from, long: b.length })
  const full = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)])
  chunks.push(full)
  from += full.length
  return views.length - 1
}
const floats = (list: number[], type: string, wide: number) => {
  const rows = list.length / wide,
    side = (f: (...n: number[]) => number) =>
      Array.from({ length: wide }, (_, k) => f(...Array.from({ length: rows }, (_, i) => list[i * wide + k])))
  const about = rows < 4000 ? { min: side(Math.min), max: side(Math.max) } : {}
  accessors.push({
    ...{
      bufferView: put(Buffer.from(new Float32Array(list).buffer)),
      componentType: 5126,
      count: rows,
      type,
    },
    ...about,
  })
  return accessors.length - 1
}
const whole = (list: number[], type: string, wide: number) => {
  accessors.push({
    ...{ bufferView: put(Buffer.from(new Uint16Array(list).buffer)), componentType: 5123 },
    ...{ count: list.length / wide, type },
  })
  return accessors.length - 1
}
/** A PNG of so many points, coloured by a rule. */
function png(size: number, of: (x: number, y: number) => readonly number[]) {
  const rows = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) rows.set(of(x, y).map(Math.round), y * (size * 3 + 1) + 1 + x * 3)
  const part = (name: string, inside: Uint8Array) => {
      const body = Buffer.concat([Buffer.from(name), inside]),
        [long, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
      long.writeUInt32BE(inside.length)
      sum.writeUInt32BE(Bun.hash.crc32(body))
      return Buffer.concat([long, body, sum])
    },
    head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const first = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([
    first,
    part('IHDR', head),
    part('IDAT', deflateSync(rows)),
    part('IEND', Buffer.alloc(0)),
  ])
}
/** Scales: how high the skin is at a place, and from that which way it leans. */
const SIZE = 128,
  high = (x: number, y: number) => {
    const [u, v] = [x / 16, y / 16],
      row = Math.floor(v),
      a = (((u + (row % 2) / 2) % 1) + 1) % 1
    return Math.max(0, 1 - Math.hypot(a - 0.5, (v - row) * 0.9 - 0.4) * 1.9)
  },
  lean = png(SIZE, (x, y) => {
    const n = new THREE.Vector3(
      high(x - 1, y) - high(x + 1, y),
      high(x, y - 1) - high(x, y + 1),
      0.32,
    ).normalize()
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128]
  }),
  skin = png(SIZE, (x, y) => {
    const c = new THREE.Color('#2f8f7a').lerp(new THREE.Color('#b9e07a'), high(x, y)).convertLinearToSRGB()
    return [c.r * 255, c.g * 255, c.b * 255]
  })

/** The body lies along x: rings around a line, thick at the chest, thin at the tail. */
const BONES = 8,
  LONG = 3.2,
  RINGS = 48,
  AROUND = 20,
  at: number[] = [],
  uv: number[] = [],
  joints: number[] = [],
  weights: number[] = [],
  order: number[] = []
const thick = (t: number) => 0.34 * Math.sin(Math.PI * Math.min(1, t ** 0.62)) ** 0.7 + 0.015
for (let i = 0; i <= RINGS; i++) {
  const t = i / RINGS,
    along = t * (BONES - 1),
    k = Math.min(BONES - 2, Math.floor(along)),
    share = along - k
  for (let j = 0; j <= AROUND; j++) {
    const a = (j / AROUND) * Math.PI * 2,
      r = thick(t)
    at.push(LONG / 2 - t * LONG, 0.32 + Math.cos(a) * r * 0.8, Math.sin(a) * r)
    uv.push((t * LONG) / 0.9, (j / AROUND) * 2)
    joints.push(k, k + 1, 0, 0)
    weights.push(1 - share, share, 0, 0)
    if (i === RINGS || j === AROUND) continue
    const p = i * (AROUND + 1) + j,
      q = p + AROUND + 1
    order.push(p, p + 1, q, p + 1, q + 1, q)
  }
}
const g = new THREE.BufferGeometry()
g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
g.setIndex(order)
g.computeVertexNormals()
const primitive = {
  attributes: {
    POSITION: floats(at, 'VEC3', 3),
    NORMAL: floats([...g.attributes.normal.array], 'VEC3', 3),
    TEXCOORD_0: floats(uv, 'VEC2', 2),
    JOINTS_0: whole(joints, 'VEC4', 4),
    WEIGHTS_0: floats(weights, 'VEC4', 4),
  },
  indices: whole(order, 'SCALAR', 1),
  material: 0,
}
const step = LONG / (BONES - 1),
  inverse = Array.from({ length: BONES }, (_, i) =>
    new THREE.Matrix4().makeTranslation(-(LONG / 2 - i * step), -0.32, 0).toArray(),
  ).flat(),
  inverseBindMatrices = floats(inverse, 'MAT4', 16)
/** A bend that travels from the head to the tail. */
function move(name: string, secs: number, wide: number, up: number) {
  const KEYS = 24,
    times = Array.from({ length: KEYS + 1 }, (_, i) => (i / KEYS) * secs),
    input = floats(times, 'SCALAR', 1),
    samplers: object[] = [],
    channels: object[] = []
  for (let b = 0; b < BONES; b++) {
    const turns = times.flatMap((_, i) => {
      const a = (i / KEYS) * Math.PI * 2 - b * 0.75,
        e = new THREE.Euler(0, Math.sin(a) * wide * (0.4 + b * 0.1), b ? Math.sin(a * 1) * up : 0)
      return new THREE.Quaternion().setFromEuler(e).toArray()
    })
    channels.push({ sampler: samplers.length, target: { node: b + 1, path: 'rotation' } })
    samplers.push({ input, output: floats(turns, 'VEC4', 4), interpolation: 'LINEAR' })
  }
  return { name, channels, samplers }
}
const animations = [move('walk', 1.2, 0.34, 0.03), move('rest', 4, 0.07, 0.02)],
  images = [skin, lean].map((b) => ({ bufferView: put(b), mimeType: 'image/png' })),
  bin = Buffer.concat(chunks),
  gltf = {
    asset: { version: '2.0', generator: 'examples/gallery/make.ts' },
    ...{ scene: 0, scenes: [{ nodes: [0] }], buffers: [{ byteLength: bin.length }] },
    bufferViews: views.map((v) => ({ buffer: 0, byteOffset: v.at, byteLength: v.long })),
    nodes: [
      { name: 'lizard', children: [1, BONES + 1] },
      ...Array.from({ length: BONES }, (_, i) => ({
        ...{ name: `spine ${i}`, translation: i ? [-step, 0, 0] : [LONG / 2, 0.32, 0] },
        ...(i < BONES - 1 && { children: [i + 2] }),
      })),
      { name: 'body', mesh: 0, skin: 0 },
    ],
    skins: [{ joints: Array.from({ length: BONES }, (_, i) => i + 1), inverseBindMatrices }],
    meshes: [{ primitives: [primitive] }],
    materials: [
      {
        name: 'skin',
        pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.45 },
        normalTexture: { index: 1, scale: 1 },
      },
    ],
    textures: [{ source: 0 }, { source: 1 }],
    ...{ images, accessors, animations },
  },
  raw = Buffer.from(JSON.stringify(gltf)),
  text = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)]),
  word = (...n: number[]) => Buffer.from(new Uint32Array(n).buffer)
await Bun.write(
  `${import.meta.dirname}/public/assets/lizard.glb`,
  Buffer.concat([
    ...[word(0x46546c67, 2, 28 + text.length + bin.length), word(text.length, 0x4e4f534a), text],
    ...[word(bin.length, 0x4e4942), bin],
  ]),
)
