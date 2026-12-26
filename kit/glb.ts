/** Takes a .glb file apart: what is in it, and its numbers. */
export type Accessor = {
  bufferView?: number
  byteOffset?: number
  componentType: number
  count: number
  type: string
  /** Whole numbers that stand for 0 to 1, or -1 to 1. */ normalized?: boolean
}
export type Primitive = {
  attributes: Record<string, number>
  indices?: number
  material?: number
  mode?: number
}
export type Part = {
  name?: string
  mesh?: number
  skin?: number
  children?: number[]
  matrix?: number[]
} & Partial<Record<'translation' | 'rotation' | 'scale', number[]>>
type Picture = { index: number }
export type Paint = {
  name?: string
  pbrMetallicRoughness?: {
    baseColorFactor?: number[]
    baseColorTexture?: Picture
    metallicRoughnessTexture?: Picture
    metallicFactor?: number
    roughnessFactor?: number
  }
  normalTexture?: Picture & { scale?: number }
  occlusionTexture?: Picture & { strength?: number }
  emissiveTexture?: Picture
  emissiveFactor?: number[]
  extensions?: {
    KHR_materials_emissive_strength?: { emissiveStrength?: number }
    KHR_materials_unlit?: object
  }
  alphaMode?: string
  alphaCutoff?: number
  doubleSided?: boolean
}
/** A recorded movement: numbers over time, and which part they move. */
export type Recorded = {
  name?: string
  channels: { sampler: number; target: { node?: number; path: string } }[]
  samplers: { input: number; output: number; interpolation?: string }[]
}
export type Gltf = {
  skins?: { joints: number[]; inverseBindMatrices?: number }[]
  animations?: Recorded[]
  scene?: number
  scenes?: { nodes?: number[] }[]
  nodes?: Part[]
  meshes?: { name?: string; primitives: Primitive[] }[]
  materials?: Paint[]
  textures?: { source: number }[]
  images?: { bufferView?: number; mimeType?: string }[]
  accessors?: Accessor[]
  bufferViews?: { byteOffset?: number; byteLength: number; byteStride?: number }[]
}
const WIDE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 },
  /** By the numbers glTF gives them: bytes, how to read one, and the largest, for those that stand for 0 to 1. */
  READ: Record<number, [number, (v: DataView, at: number) => number, number]> = {
    5120: [1, (v, at) => v.getInt8(at), 127],
    5121: [1, (v, at) => v.getUint8(at), 255],
    5122: [2, (v, at) => v.getInt16(at, true), 32767],
    5123: [2, (v, at) => v.getUint16(at, true), 65535],
    5125: [4, (v, at) => v.getUint32(at, true), 1],
    5126: [4, (v, at) => v.getFloat32(at, true), 1],
  }

/** Takes a .glb apart: what is in it, and its numbers. */
export function openGlb(raw: Uint8Array) {
  const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
  if (raw.length < 20 || v.getUint32(0, true) !== 0x46546c67) throw new Error('not a .glb file')
  const long = v.getUint32(12, true),
    text = new TextDecoderLite().decode(raw.subarray(20, 20 + long)),
    rest = 20 + long + 8
  return { gltf: JSON.parse(text) as Gltf, bin: raw.subarray(rest) }
}
/** The engine has no TextDecoder. */
class TextDecoderLite {
  decode(b: Uint8Array) {
    let out = ''
    for (let i = 0; i < b.length; i += 4096) out += String.fromCharCode(...b.subarray(i, i + 4096))
    return decodeURIComponent(escape(out))
  }
}
export function numbers({ gltf, bin }: ReturnType<typeof openGlb>, index: number) {
  const a = gltf.accessors![index],
    wide = WIDE[a.type],
    read = READ[a.componentType]
  if (!wide || !read || a.bufferView === undefined) throw new Error('numbers of a kind that cannot be read')
  const view = gltf.bufferViews![a.bufferView],
    step = view.byteStride ?? wide * read[0],
    from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0),
    v = new DataView(bin.buffer, bin.byteOffset, bin.byteLength),
    out = new Float64Array(a.count * wide)
  for (let i = 0; i < a.count; i++)
    for (let k = 0; k < wide; k++) out[i * wide + k] = read[1](v, from + i * step + k * read[0])
  return { wide, out, most: read[2] }
}
