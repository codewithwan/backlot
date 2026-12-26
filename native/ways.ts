/** Ways to draw: a shader, the shape of the numbers it reads, and how the result lands on the picture. The card learns every way only once. */
import * as THREE from 'three'
import { distances } from '../kit/shader'
import { native } from './engine'
import { type Shader, translate, width } from './glsl'

export type Thing = THREE.Mesh | THREE.Points | THREE.Sprite | THREE.Line
export type Way = { id: number; shader: Shader }
/** As it is, only its shape, or how far away it is. */
export type Look = 'whole' | 'dark' | 'far'

/** The same shape without any colour. */
const dark = (f: string) =>
  f.replace(/void\s+main\s*\(\s*\)/, 'void coloured()') +
  '\nvoid main() { coloured(); gl_FragColor.rgb = vec3(0.0); }'
/** Numbers for the corners of a shape, or for its copies. */
export const lane = (thing: Thing, name: string) =>
  ((thing.geometry as THREE.BufferGeometry).attributes[name] ??
    (name === 'instanceColor' ? (thing as THREE.InstancedMesh).instanceColor : undefined)) as
    THREE.BufferAttribute | undefined
/** 0 = triangles, 1 = a line between every two points, 2 = one line through all. */
const formOf = (thing: Thing) =>
  !(thing as THREE.Line).isLine ? 0 : (thing as THREE.LineSegments).isLineSegments ? 1 : 2

/** Which numbers each corner reads, and where they go. */
const lanes = (shader: Shader, thing: Thing) =>
  shader.inputs.flatMap((i) => {
    if (i.type === 'mat4') return [64, 1, 4, ...[0, 1, 2, 3].flatMap((k) => [i.place + k, k * 16, 4])]
    const a = lane(thing, i.name)
    if (!a) throw new Error(`the shape has no ${i.name}`)
    const each = +(
      thing instanceof THREE.Points || !!(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute
    )
    return [a.itemSize * 4, each, 1, i.place, 0, Math.min(a.itemSize, width(i.type))]
  })

export class Ways {
  private known = new Map<string, Way | null>()
  /** The same by the things themselves, because it is asked for every one of them in every picture. */
  private near = new WeakMap<object, WeakMap<object, (Way | null | undefined)[]>>()
  /** Materials that are drawn the same way share a name. */
  private names = new WeakMap<object, number>()
  private words = new Map<string, number>()
  constructor(private next: () => number) {}
  private name(m: THREE.ShaderMaterial) {
    let n = this.names.get(m)
    if (n === undefined) {
      const way = [m.vertexShader, m.fragmentShader, JSON.stringify(m.defines ?? null), m.transparent]
        .concat([m.blending, m.depthTest, m.depthWrite, m.side] as never[])
        .join('\n')
      n = this.words.get(way) ?? this.next()
      this.words.set(way, n)
      this.names.set(m, n)
    }
    return n
  }
  /** Null when the card refused it: said once, then left out. */
  of(m: THREE.ShaderMaterial, thing: Thing, flipped: boolean, look: Look): Way | null {
    const g = thing.geometry as THREE.BufferGeometry
    let of = this.near.get(m)
    if (!of) this.near.set(m, (of = new WeakMap()))
    let all = of.get(g)
    if (!all) of.set(g, (all = []))
    let n = 0
    // numbers may be added to a shape later
    for (const _ in g.attributes) n++
    const at =
      n * 32 +
      (look === 'whole' ? 0 : look === 'dark' ? 1 : 2) * 8 +
      (+flipped |
        (+(thing instanceof THREE.InstancedMesh) << 1) |
        (+!!(thing as THREE.LineSegments).isLineSegments << 2))
    const had = all[at]
    return had === undefined ? (all[at] = this.find(m, thing, flipped, look)) : had
  }
  private find(m: THREE.ShaderMaterial, thing: Thing, flipped: boolean, look: Look): Way | null {
    const g = thing.geometry as THREE.BufferGeometry,
      points = thing instanceof THREE.Points,
      instanced = thing instanceof THREE.InstancedMesh,
      form = formOf(thing)
    let key = `${this.name(m)} ${+points}${+instanced}${+flipped}${look}${form}`
    for (const k in g.attributes) key += ` ${k}${g.attributes[k].itemSize}`
    const had = this.known.get(key)
    if (had !== undefined) return had
    let made: Way | null = null
    try {
      const f = m.fragmentShader,
        far = look === 'far',
        // a twin says how far away it is by itself
        fragment = look === 'dark' ? dark(f) : far && !f.includes('coloured()') ? distances(f) : f,
        shader = translate({ vertex: m.vertexShader, fragment, instanced, points, defines: m.defines }),
        blend = far || !m.transparent ? 0 : m.blending === THREE.AdditiveBlending ? 2 : 1,
        side = far || points || form || m.side === THREE.DoubleSide ? 0 : m.side === THREE.BackSide ? 2 : 1,
        state = [blend, +(far || m.depthTest), +(far || m.depthWrite), side, +flipped]
      made = { id: this.next(), shader }
      native.pipeline(
        ...([made.id, shader.vertex, shader.fragment, new Uint32Array(lanes(shader, thing))] as const),
        new Uint32Array([...state, +far, +(shader.pictures.length > 1), form]),
      )
    } catch (e) {
      console.warn(`cannot draw ${thing.type} ${thing.name}:`, String(e).slice(0, 1500))
      made = null
    }
    this.known.set(key, made)
    return made
  }
}
