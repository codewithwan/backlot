/** A quick picture of a shape without the engine: `bun sculpt/see.ts <player> <out.png> [parts] [angles] [y0 y1]`. Only for whoever is making it. */
import { draw } from './draw'
import { player } from './player'
import { png } from './glb'
import { PEOPLE } from './people'
import { posed } from './pose'
import { THINGS, thing } from './village'
import { measure } from '../src/world/body/bones'
import { clear, still } from '../src/world/body/pose'
import { lookOf } from '../src/world/looks'

const [id, out, only = '', angles = '0,0.6,1.57,3.14', y0 = '0', y1 = '2'] = process.argv.slice(2),
  size = Number(process.env.SIZE ?? 512),
  only1 = { size, only: only ? new RegExp(`^(${only})$`) : undefined },
  views = angles.split(',').map(Number),
  S = Number(process.env.TALL ?? 700),
  [lo, hi] = [Number(y0), Number(y1)],
  W = Math.round(S * Number(process.env.WIDE ?? 0.8)),
  rgb = new Uint8Array(W * views.length * S * 3).fill(150)
let b = PEOPLE[id] ? PEOPLE[id]() : THINGS[id] ? thing({ ...THINGS[id], size }) : player(id, only1)
if (!process.env.RAW && !THINGS[id] && !PEOPLE[id]) {
  // as he stands: with the bones of the game
  const pose = clear(still())
  Object.assign(pose.face, JSON.parse(process.env.FACE ?? '{}'))
  b = posed(b, measure(lookOf(id)), pose)
}
views.forEach((a, nth) => {
  const one = draw(b, a, { lo, hi, W, S })
  for (let i = 0; i < W * S; i++) if (one[i * 4 + 3]) rgb.set(one.subarray(i * 4, i * 4 + 3), (Math.floor(i / W) * W * views.length + nth * W + (i % W)) * 3)
})
await Bun.write(out, png(W * views.length, rgb, S))
if (process.env.PAGE) await Bun.write(process.env.PAGE, png(b.size, b.colour))
