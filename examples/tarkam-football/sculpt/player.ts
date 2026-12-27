/** One player as a finished shape: all of his parts, with their colours and what holds them. */
import { PLAYERS } from '../src/players'
import { measure } from '../src/world/body/bones'
import { DAILY, lookOf } from '../src/world/looks'
import { bodyParts } from './body'
import type { Field } from './field'
import { type Clay, headParts } from './head'
import { fewer, net } from './mesh'
import { hex, type Paints, paintsOf } from './paints'
import { bake, type Baked, type Colour, type Part } from './skin'

/** How dull each part is: eyes are wet, hair and teeth shine a little, everything else is cloth. */
const ROUGH: Record<string, number> = { eyes: 0.14, teeth: 0.3, hair: 0.58, brows: 0.7, moustache: 0.7, legs: 0.72 },
  BARE = new Set(['skin', 'arms', 'legs'])
/** Clay to a finished shape with its pictures. */
export function finished(clay: readonly Clay[], { size = 1024, detail = 1, coarse = 1, flesh = undefined as Colour | undefined } = {}): Baked {
  const parts: Part[] = clay.map((q) => {
      const m = net(q.field, q.bounds, q.net),
        want = Math.round(q.many * detail)
      let less = fewer(m, want, q.worth)
      // thin things, such as leaves, take more than one round
      for (let i = 0; i < 6 && less.sides.length / 3 > want * 1.1; i++) less = fewer(less, want, q.worth)
      if (process.env.TELL) console.log(q.name, m.sides.length / 3, '->', less.sides.length / 3)
      return { ...q, mesh: less, rough: q.rough ?? ROUGH[q.name], flesh: BARE.has(q.name) ? flesh : undefined }
    }),
    // corners see everything that is near, but only within its box
    near = clay
      .filter((q) => !/^(eyes|lid|under|brows|teeth)$/.test(q.name))
      .map(({ field, bounds: [lo, hi] }) => ({ field, lo, hi })),
    all: Field = (x, y, w) => {
      let d = 0.12 * coarse
      for (const { field, lo, hi } of near) {
        const far = Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - w, w - hi[2])
        if (far > d) continue
        d = Math.min(d, field(x, y, w))
      }
      return d
    }
  return bake(parts, size, all, coarse)
}
/** `ujang` in the shirt of his team, `ujang-daily` in his own clothes. */
export function clayOf(name: string): Clay[] {
  const [id, daily] = name.split('-')
  if (daily) {
    const d = DAILY[id],
      own = lookOf(id, 'daily'),
      size = measure(own),
      paint: Paints = { shirt: hex(d.shirt), second: hex(d.second), trim: hex(d.trim), number: hex(d.second), pants: hex(d.pants), socks: hex('#f2ede0') },
      // nobody stands in the goal in his own clothes
      who = { ...PLAYERS.find((q) => q.id === id)!, position: 'defender' as const }
    return [...headParts(own, size, paint), ...bodyParts(who, own, size, paint, d.cloth, { cut: d.cut, text: d.text })]
  }
  const p = PLAYERS.find((q) => q.id === id)!,
    look = lookOf(id),
    z = measure(look),
    c = paintsOf(p.team, p.position === 'keeper')
  return [...headParts(look, z, c), ...bodyParts(p, look, z, c)]
}
export const player = (id: string, { size = 1024, detail = 1, only }: { size?: number; detail?: number; only?: RegExp } = {}): Baked =>
  finished(
    clayOf(id).filter((q) => !only || only.test(q.name)),
    { size, detail, flesh: hex(lookOf(id.split('-')[0], id.endsWith('-daily') ? 'daily' : 'kit').skin) },
  )
