/** Models made in Blender or elsewhere, saved as one .glb file: shapes, colours, PNG pictures and the tree of parts, so a part can be turned by its
    name. No bones and no recorded movement: see docs/GAMES.md. */
import * as THREE from 'three'
import { bytes, points, texture } from './pictures'

type Accessor = {
  bufferView?: number
  byteOffset?: number
  componentType: number
  count: number
  type: string
}
type Primitive = { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }
type Part = { name?: string; mesh?: number; children?: number[]; matrix?: number[] } & Partial<
  Record<'translation' | 'rotation' | 'scale', number[]>
>
type Paint = {
  name?: string
  pbrMetallicRoughness?: {
    baseColorFactor?: number[]
    baseColorTexture?: { index: number }
    metallicFactor?: number
    roughnessFactor?: number
  }
  emissiveFactor?: number[]
  alphaMode?: string
  alphaCutoff?: number
  doubleSided?: boolean
}
type Gltf = {
  scene?: number
  scenes?: { nodes?: number[] }[]
  nodes?: Part[]
  meshes?: { name?: string; primitives: Primitive[] }[]
  materials?: Paint[]
  textures?: { source: number }[]
  images?: { bufferView?: number }[]
  accessors?: Accessor[]
  bufferViews?: { byteOffset?: number; byteLength: number; byteStride?: number }[]
}
const WIDE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 },
  /** By the numbers glTF gives them: bytes, how to read one, and the largest, for those that stand for 0 to 1. */
  READ: Record<number, [number, (v: DataView, at: number) => number, number]> = {
    5121: [1, (v, at) => v.getUint8(at), 255],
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
function numbers({ gltf, bin }: ReturnType<typeof openGlb>, index: number) {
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
const NAMES: Record<string, string> = {
  POSITION: 'position',
  NORMAL: 'normal',
  TEXCOORD_0: 'uv',
  COLOR_0: 'color',
}
function shape(file: ReturnType<typeof openGlb>, p: Primitive) {
  const g = new THREE.BufferGeometry()
  for (const [theirs, ours] of Object.entries(NAMES)) {
    if (p.attributes[theirs] === undefined) continue
    const { wide, out, most } = numbers(file, p.attributes[theirs]),
      small = ours === 'color' || ours === 'uv' ? most : 1
    g.setAttribute(
      ours,
      new THREE.BufferAttribute(
        Float32Array.from(out, (x) => x / small),
        wide,
      ),
    )
  }
  if (p.indices !== undefined)
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(numbers(file, p.indices).out), 1))
  if (!g.attributes.normal) g.computeVertexNormals()
  return g
}
function paint(q: Paint, pictures: (THREE.Texture | null)[], corners: boolean) {
  const { pbrMetallicRoughness: p = {} } = q,
    [r, g, b, a] = p.baseColorFactor ?? [1, 1, 1, 1],
    m = new THREE.MeshStandardMaterial({
      ...{ name: q.name ?? '', roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1 },
      ...{ transparent: q.alphaMode === 'BLEND', opacity: a, vertexColors: corners },
      ...{ alphaTest: q.alphaMode === 'MASK' ? (q.alphaCutoff ?? 0.5) : 0 },
      ...{ side: q.doubleSided ? THREE.DoubleSide : THREE.FrontSide },
      map: p.baseColorTexture ? pictures[p.baseColorTexture.index] : null,
    })
  m.color.setRGB(r, g, b)
  if (q.emissiveFactor) m.emissive.setRGB(...(q.emissiveFactor as [number, number, number]))
  return m
}
async function build(file: ReturnType<typeof openGlb>): Promise<THREE.Group> {
  const { gltf, bin } = file,
    cut = (i: number) => {
      const { byteOffset = 0, byteLength } = gltf.bufferViews![i]
      return bin.slice(byteOffset, byteOffset + byteLength)
    },
    pictures = await Promise.all(
      (gltf.textures ?? []).map(async ({ source }) => {
        const view = gltf.images?.[source]?.bufferView
        return view === undefined ? null : texture(await points(cut(view)), false)
      }),
    ),
    piece = (p: Primitive) => {
      const g = shape(file, p)
      return new THREE.Mesh(
        g,
        paint(gltf.materials?.[p.material ?? -1] ?? {}, pictures, !!g.attributes.color),
      )
    }
  const part = (i: number): THREE.Object3D => {
    const q = gltf.nodes![i],
      o = new THREE.Group()
    o.name = q.name ?? ''
    if (q.matrix) o.applyMatrix4(new THREE.Matrix4().fromArray(q.matrix))
    if (q.translation) o.position.fromArray(q.translation)
    if (q.rotation) o.quaternion.fromArray(q.rotation as [number, number, number, number])
    if (q.scale) o.scale.fromArray(q.scale)
    if (q.mesh !== undefined)
      for (const p of gltf.meshes![q.mesh].primitives) if ((p.mode ?? 4) === 4) o.add(piece(p))
    for (const c of q.children ?? []) o.add(part(c))
    return o
  }
  const all = new THREE.Group()
  for (const i of gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []) all.add(part(i))
  return all
}
const kept = new Map<string, Promise<THREE.Group>>()
/** The model in this file, a new copy every time that shares its shapes and materials with the others. */
export async function model(url: string): Promise<THREE.Group> {
  let m = kept.get(url)
  if (!m) kept.set(url, (m = bytes(url).then(openGlb).then(build)))
  return (await m).clone(true)
}
