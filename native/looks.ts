/** What the shaders read about colours, light and pictures, written down once for every material in every picture. */
import type * as THREE from 'three'
import { LIGHT } from '../kit/light'
import type { Value } from './glsl'
import { put, type Values } from './numbers'
import type { Way } from './ways'

const SHARED: Record<string, unknown> = LIGHT
type Parts = { own: Value[]; /** from, to, from, to ... */ runs: number[] }
export class Looks {
  /** Every material by itself, for its own values. */
  private own = new WeakMap<object, number>()
  private looks = new Map<number, number>()
  /** The first values of every way to draw. */
  private firsts = new Map<number, number>()
  private owned = new WeakMap<object, Map<number, Parts>>()
  constructor(
    private values: Values,
    private next: () => number,
  ) {}
  /** Values written so far are not to be used again. */
  fresh() {
    this.looks.clear()
    this.firsts.clear()
  }
  /** What belongs to this material alone, and from where to where the rest lies. */
  private parts(m: THREE.ShaderMaterial, id: number, all: Value[], size: number): Parts {
    let ways = this.owned.get(m.uniforms)
    if (!ways) this.owned.set(m.uniforms, (ways = new Map()))
    const had = ways.get(id)
    if (had) return had
    const p: Parts = { own: [], runs: [] }
    all.forEach((v, i) => {
      const u = m.uniforms[v.name],
        [from, to] = [v.at / 4, i + 1 < all.length ? all[i + 1].at / 4 : size]
      if (!u || u !== SHARED[v.name]) p.own.push(v)
      else if (p.runs.length && p.runs[p.runs.length - 1] === from) p.runs[p.runs.length - 1] = to
      else p.runs.push(from, to)
    })
    ways.set(id, p)
    return p
  }
  /** The values of a material, once for every picture. A material that sets a value `uGone` in `onBeforeRender` has them for every thing by itself. */
  of(m: THREE.ShaderMaterial, { shader: s, id }: Way) {
    let nr = this.own.get(m)
    if (nr === undefined) this.own.set(m, (nr = this.next()))
    const gone = m.uniforms.uGone?.value,
      key = nr * 2 ** 26 + id,
      had = gone ? undefined : this.looks.get(key)
    if (had !== undefined) return had
    const size = Math.max(1, s.bytes / 4),
      at = this.values.room(size),
      { list } = this.values,
      first = this.firsts.get(id)
    // what a material does not have is 0, not what lay there before
    list.fill(0, at, at + size)
    let own = s.values
    if (first === undefined) this.firsts.set(id, at)
    else {
      // light, fog and shadows are the same for everybody who is drawn this way: copied in one go
      const p = this.parts(m, id, s.values, size)
      for (let i = 0; i < p.runs.length; i += 2)
        list.copyWithin(at + p.runs[i], first + p.runs[i], first + p.runs[i + 1])
      own = p.own
    }
    for (const v of own) put(list, at + v.at / 4, m.uniforms[v.name]?.value, v.many)
    if (!gone) this.looks.set(key, at * 4)
    return at * 4
  }
}
