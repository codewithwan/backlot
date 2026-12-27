/** The village that watches: the same body as a player, in clothes of their own. Who they are and how they sit or stand is in src/world/neighbours.ts. */
import type { Player } from '../src/players'
import { type Joints, measure, nr } from '../src/world/body/bones'
import { FEW, few, homeOf, lookOfNeighbour, WHO } from '../src/world/neighbours'
import { bodyParts } from './body'
import { cut, egg, type Field, melt, noise, pill, soft } from './field'
import { type Clay, headParts } from './head'
import { hex, mixed, type Paints } from './paints'
import { finished } from './player'
import { posed } from './pose'
import type { Baked } from './skin'

/** Cloth over her hair, around her face and down over her shoulders. */
function veil(at: Joints, chin: number, H: number, s: number, c: string): Clay {
  const tone = hex(c),
    y = (k: number) => chin + k * H,
    hood = egg([0, y(0.54), -0.05 * H], [0.475 * H, 0.56 * H, 0.5 * H]),
    /** Where her face looks out. */
    window: Field = (a, b, w) => Math.max((Math.hypot(a / (0.315 * H), (b - y(0.41)) / ((b > y(0.41) ? 0.38 : 0.39) * H)) - 1) * 0.25 * H, -w),
    drape = melt(0.12 * H, egg([0, at.chest[1] + 0.21 * s, 0.0], [0.235 * s, 0.17 * s, 0.155 * s]), pill([0, y(-0.25), -0.02 * H], [0, y(0.15), -0.04 * H], 0.29 * H, 0.33 * H)),
    whole = melt(0.14 * H, hood, drape)
  return {
    ...{ name: 'veil', net: 0.0105 * s, many: 1500, sharp: 0.7, dark: 0.8, tint: [0.5, 0.42, 0.5] },
    field: (a, b, w) => {
      const d = whole(a, b, w)
      return cut(() => (Math.abs(d) > 0.03 ? d : d - 0.006 * s * Math.sin(Math.atan2(a, w) * 9 + b * 14 + 2 * noise(a * 6, b * 6, w * 6)) * soft(b, y(0.15), y(-0.3))), window, 0.02 * H)(a, b, w)
    },
    bounds: [[-0.3 * s, at.chest[1] - 0.02 * s, -0.3 * s], [0.3 * s, y(1.15), 0.3 * s]],
    colour: (a, b, w) => mixed(tone, [1, 1, 1], window(a, b, w) < 0.02 * H && w > 0 ? 0.25 : 0),
    weights: (_a, b) => {
      const k = soft(b, y(-0.18), y(0.12))
      return [[nr.chest, 1 - k], [nr.head, k]]
    },
  }
}
function gown(at: Joints, s: number, c: string, belly: number): Clay {
  const tone = hex(c),
    top = at.hips[1] - 0.005 * s,
    low = 0.075 * s,
    r = (y: number) => 0.168 * s + 0.02 * belly * s + 0.055 * s * soft(y, top, low),
    f: Field = (x, y, z) => {
      const fold = 0.011 * s * Math.sin(Math.atan2(x, z) * 9 + 1.5 * noise(x * 5, y * 2, z * 5)) * soft(y, top, low + 0.2 * s),
        d = (Math.hypot(x / 1, z / 0.86) - r(y)) * 0.86 - fold
      return Math.max(d, y - top, low - y)
    }
  return {
    ...{ name: 'gown', field: f, net: 0.012 * s, many: 900, sharp: 0.8, dark: 0.8, tint: [0.5, 0.42, 0.5] },
    bounds: [[-0.32 * s, 0, -0.3 * s], [0.32 * s, top + 0.03 * s, 0.3 * s]],
    colour(x, y, z) {
      // small flowers, and a border
      const [u, v] = [Math.atan2(x, z) * 0.22, y / s],
        d = Math.hypot((((u / 0.07) % 1) + 1) % 1 - 0.5, (((v / 0.07 + (Math.floor(u / 0.07) & 1) * 0.5) % 1) + 1) % 1 - 0.5)
      if (y < low + 0.03 * s) return mixed(tone, [1, 0.95, 0.8], 0.6)
      return mixed(tone, d < 0.09 ? [1, 0.85, 0.4] : [1, 0.95, 0.9], soft(d, 0.24, 0.2) * 0.8)
    },
    weights: () => [[nr.hips, 1]],
  }
}
/** Fingers go with their hand and a face with its head: nobody sees that from the field. */
function fewer({ joints, weights }: Baked) {
  const j = new Uint8Array(joints.length),
    w = new Float32Array(weights.length)
  for (let i = 0; i < joints.length; i += 4) {
    const sum = new Map<number, number>()
    for (let k = 0; k < 4; k++) if (weights[i + k]) sum.set(few[joints[i + k]], (sum.get(few[joints[i + k]]) ?? 0) + weights[i + k])
    ;[...sum].forEach(([n, share], k) => {
      j[i + k] = n
      w[i + k] = share
    })
  }
  if (Math.max(...j) >= FEW.length) throw new Error('a bone nobody has')
  return { joints: j, weights: w }
}
export const PEOPLE: Record<string, () => Baked> = Object.fromEntries(
  Object.entries(WHO).map(([id, w]) => [
    id,
    () => {
      const look = lookOfNeighbour(id),
        z = measure(look),
        shirt = hex(w.shirt),
        second = hex(w.second ?? w.shirt),
        c: Paints = { ...{ shirt, second, trim: mixed(shirt, [0, 0, 0], 0.2), number: shirt, socks: second }, pants: hex(w.pants ?? '#4a3f38') },
        who = { ...{ id, name: id, seed: w.seed, number: 0, team: 'rawa', shoes: '' }, position: w.long ? 'keeper' : 'defender' } as unknown as Player,
        clay = [...headParts(look, z, c), ...bodyParts(who, look, z, c, w.plain ?? 'plain')].filter((q) => !(w.gown && q.name === 'pants'))
      if (w.veil) clay.push(veil(z.at, z.chin, z.head, z.s, w.veil))
      if (w.gown) clay.push(gown(z.at, z.s, w.gown, look.belly))
      // made as they sit or stand, face and fingers included: from there the few bones that are left move them
      const b = posed(finished(clay, { size: 512, detail: 0.36, flesh: hex(look.skin) }), z, homeOf(id))
      return { ...b, ...fewer(b) }
    },
  ]),
)
