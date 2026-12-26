/** Models made in Blender or elsewhere, saved as one .glb file: shapes, colours, PNG pictures, bones, recorded movement, and the tree of parts, so
    a part can be turned by its name. */
import * as THREE from 'three'
import { type Gltf, numbers, openGlb, type Paint, type Part, type Primitive } from './glb'
import { bytes, points, texture } from './pictures'

type File = ReturnType<typeof openGlb>
type Pictures = (THREE.Texture | null)[]
const NAMES: Record<string, string> = {
  POSITION: 'position',
  NORMAL: 'normal',
  TEXCOORD_0: 'uv',
  COLOR_0: 'color',
  JOINTS_0: 'skinIndex',
  WEIGHTS_0: 'skinWeight',
}
function shape(file: File, p: Primitive) {
  const g = new THREE.BufferGeometry()
  for (const [theirs, ours] of Object.entries(NAMES)) {
    if (p.attributes[theirs] === undefined) continue
    const { wide, out, most } = numbers(file, p.attributes[theirs]),
      small =
        ours === 'skinIndex' ||
        (ours === 'position' && !file.gltf.accessors![p.attributes[theirs]].normalized)
          ? 1
          : most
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
function paint(q: Paint, pictures: Pictures, corners: boolean) {
  const { pbrMetallicRoughness: p = {} } = q,
    [r, g, b, a] = p.baseColorFactor ?? [1, 1, 1, 1],
    at = (t?: { index: number }) => (t ? pictures[t.index] : null),
    rough = at(p.metallicRoughnessTexture),
    m = new THREE.MeshStandardMaterial({
      ...{ name: q.name ?? '', roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1 },
      ...{ transparent: q.alphaMode === 'BLEND', opacity: a, vertexColors: corners },
      ...{ alphaTest: q.alphaMode === 'MASK' ? (q.alphaCutoff ?? 0.5) : 0 },
      ...{ side: q.doubleSided ? THREE.DoubleSide : THREE.FrontSide },
      ...{ map: at(p.baseColorTexture), roughnessMap: rough, metalnessMap: rough },
      ...{
        normalMap: at(q.normalTexture),
        aoMap: at(q.occlusionTexture),
        emissiveMap: at(q.emissiveTexture),
      },
      aoMapIntensity: q.occlusionTexture?.strength ?? 1,
      emissiveIntensity: q.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
    }),
    bump = q.normalTexture?.scale ?? 1
  m.color.setRGB(r, g, b)
  // pictures of models count their rows from above
  m.normalScale.set(bump, -bump)
  if (q.emissiveFactor) m.emissive.setRGB(...(q.emissiveFactor as [number, number, number]))
  if (!q.extensions?.KHR_materials_unlit) return m
  const { map, color, transparent, opacity, alphaTest, side, vertexColors } = m
  return new THREE.MeshBasicMaterial({ map, color, transparent, opacity, alphaTest, side, vertexColors })
}
const picturesOf = ({ gltf, bin }: File): Promise<Pictures> =>
  Promise.all(
    (gltf.textures ?? []).map(async ({ source }) => {
      const { bufferView, mimeType } = gltf.images?.[source] ?? {}
      if (bufferView === undefined) return null
      if (mimeType && mimeType !== 'image/png')
        throw new Error(`a picture in this model is ${mimeType}: save it again with pictures as PNG`)
      const { byteOffset = 0, byteLength } = gltf.bufferViews![bufferView]
      return texture(await points(bin.slice(byteOffset, byteOffset + byteLength)), false)
    }),
  )
const PATHS: Record<
  string,
  [string, typeof THREE.VectorKeyframeTrack | typeof THREE.QuaternionKeyframeTrack]
> = {
  translation: ['position', THREE.VectorKeyframeTrack],
  rotation: ['quaternion', THREE.QuaternionKeyframeTrack],
  scale: ['scale', THREE.VectorKeyframeTrack],
}
/** Recorded movement, in the words of three.js. */
function clips(file: File, names: string[]) {
  return (file.gltf.animations ?? []).map(({ name, channels, samplers }, i) => {
    const tracks = channels.flatMap(({ sampler, target: { node, path } }) => {
      const how = PATHS[path],
        { input, output, interpolation } = samplers[sampler]
      if (!how || node === undefined) return []
      const times = Float32Array.from(numbers(file, input).out),
        { out, wide, most } = numbers(file, output),
        // a curve comes with a way in and a way out of each value: the values alone are close enough
        all = interpolation === 'CUBICSPLINE' ? out.filter((_, k) => Math.floor(k / wide) % 3 === 1) : out,
        values = Float32Array.from(all, (x) => (path === 'rotation' ? x / most : x))
      const track = new how[1](`${names[node]}.${how[0]}`, times as never, values as never)
      if (interpolation === 'STEP') track.setInterpolation(THREE.InterpolateDiscrete)
      return [track]
    })
    return new THREE.AnimationClip(name ?? `move ${i + 1}`, undefined, tracks)
  })
}
/** One name for each part, in letters a movement can point to. */
function namesOf(nodes: Part[]) {
  const seen = new Map<string, number>()
  return nodes.map(({ name }, i) => {
    const plain = THREE.PropertyBinding.sanitizeNodeName(name || `part_${i}`),
      n = seen.get(plain) ?? 0
    seen.set(plain, n + 1)
    return n ? `${plain}_${n}` : plain
  })
}
function place(o: THREE.Object3D, q: Part) {
  if (q.matrix) o.applyMatrix4(new THREE.Matrix4().fromArray(q.matrix))
  if (q.translation) o.position.fromArray(q.translation)
  if (q.rotation) o.quaternion.fromArray(q.rotation as [number, number, number, number])
  if (q.scale) o.scale.fromArray(q.scale)
}
/** Hangs the skins on their bones, once every part stands where it belongs. */
function bind(file: File, parts: THREE.Object3D[], skins: [THREE.SkinnedMesh, number][]) {
  const made = (file.gltf.skins ?? []).map(({ joints, inverseBindMatrices }) => {
    const raw = inverseBindMatrices === undefined ? null : Array.from(numbers(file, inverseBindMatrices).out)
    return new THREE.Skeleton(
      joints.map((j) => parts[j] as THREE.Bone),
      joints.map((_, i) => (raw ? new THREE.Matrix4().fromArray(raw, i * 16) : new THREE.Matrix4())),
    )
  })
  for (const [mesh, skin] of skins) mesh.bind(made[skin], new THREE.Matrix4())
}
async function build(file: File): Promise<THREE.Group> {
  const { gltf } = file as { gltf: Gltf },
    pictures = await picturesOf(file),
    nodes = gltf.nodes ?? [],
    names = namesOf(nodes),
    parts: THREE.Object3D[] = [],
    skins: [THREE.SkinnedMesh, number][] = [],
    bones = new Set(gltf.skins?.flatMap((s) => s.joints)),
    piece = (p: Primitive, skin?: number) => {
      const g = shape(file, p),
        m = paint(gltf.materials?.[p.material ?? -1] ?? {}, pictures, !!g.attributes.color)
      if (skin === undefined || !g.attributes.skinIndex) return new THREE.Mesh(g, m)
      const mesh = new THREE.SkinnedMesh(g, m)
      // where it reaches depends on its bones, and to ask every corner takes too long
      mesh.frustumCulled = false
      skins.push([mesh, skin])
      return mesh
    }
  const part = (i: number): THREE.Object3D => {
    const q = nodes[i],
      o = (parts[i] = bones.has(i) ? new THREE.Bone() : new THREE.Group())
    o.name = names[i]
    place(o, q)
    if (q.mesh !== undefined)
      for (const p of gltf.meshes![q.mesh].primitives) if ((p.mode ?? 4) === 4) o.add(piece(p, q.skin))
    for (const c of q.children ?? []) o.add(part(c))
    return o
  }
  const all = new THREE.Group()
  for (const i of gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []) all.add(part(i))
  all.updateMatrixWorld(true)
  bind(file, parts, skins)
  all.animations = clips(file, names)
  all.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true
  })
  return all
}
/** A copy that has bones of its own, and shares shapes and materials. */
export function copyOf(from: THREE.Group): THREE.Group {
  const to = from.clone(true),
    pairs = new Map<THREE.Object3D, THREE.Object3D>(),
    walk = (a: THREE.Object3D, b: THREE.Object3D) => {
      pairs.set(a, b)
      a.children.forEach((c, i) => walk(c, b.children[i]))
    }
  walk(from, to)
  for (const [a, b] of pairs) {
    if (!(a as THREE.SkinnedMesh).isSkinnedMesh) continue
    const { skeleton, bindMatrix } = a as THREE.SkinnedMesh,
      own = skeleton.bones.map((bone) => pairs.get(bone) as THREE.Bone)
    ;(b as THREE.SkinnedMesh).bind(new THREE.Skeleton(own, skeleton.boneInverses), bindMatrix)
  }
  to.animations = from.animations
  return to
}
const kept = new Map<string, Promise<THREE.Group>>()
/** The model in this file, a new copy every time. Its recorded movements are in `animations`: see kit/moves.ts. */
export async function model(url: string): Promise<THREE.Group> {
  let m = kept.get(url)
  if (!m) kept.set(url, (m = bytes(url).then(openGlb).then(build)))
  return copyOf(await m)
}
export { build as buildModel }
