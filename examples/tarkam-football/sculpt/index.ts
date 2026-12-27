/** Makes everything one sees: `bun sculpt/index.ts`, or only some of it, `bun sculpt/index.ts ujang shop ground`. Nothing here was made by anybody else.
    Players go to public/assets/players and their pictures for the menus to public/assets/faces, the village to public/assets/village.
    Pictures for buttons and the logo go to public/assets/icons: `bun sculpt/index.ts icons`. */
import { mkdirSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { PLAYERS } from '../src/players'
import { bodyOf } from '../src/world/looks'
import { glb } from './glb'
import { face } from './faces'
import { ground } from './ground'
import { PEOPLE } from './people'
import { player } from './player'
import { THINGS, thing } from './village'

const OUT = `${import.meta.dir}/../public/assets`,
  // everybody twice: in the shirt of his team, and as he plays every day
  ids = PLAYERS.flatMap((p) => [p.id, bodyOf(p.id, 'daily')])
if (process.argv[2] === '--one') {
  const id = process.argv[3],
    own = ids.includes(id),
    b = own ? player(id) : PEOPLE[id] ? PEOPLE[id]() : thing(THINGS[id])
  await Bun.write(`${OUT}/${own ? 'players' : 'village'}/${id}.glb`, glb(id, b, { skinned: own || id in PEOPLE }))
  // his picture for the menus is taken in the clothes of every day
  if (id.endsWith('-daily')) await face(id.replace('-daily', ''), b, `${OUT}/faces`)
  console.log(`${id}: ${b.sides.length / 3} sides, ${b.at.length / 3} corners`)
} else {
  for (const d of ['players', 'village', 'faces']) mkdirSync(`${OUT}/${d}`, { recursive: true })
  const ask = process.argv.slice(2),
    all = [...ids, ...Object.keys(PEOPLE), ...Object.keys(THINGS)],
    wrong = ask.filter((id) => id !== 'ground' && id !== 'icons' && !all.includes(id)),
    left = all.filter((id) => !ask.length || ask.includes(id)),
    // one program for each, as many at a time as there is room for
    worker = async () => {
      for (let id = left.shift(); id; id = left.shift()) {
        const p = Bun.spawn([process.execPath, import.meta.path, '--one', id], { stdout: 'inherit', stderr: 'inherit' })
        if (await p.exited) process.exitCode = 1
      }
    }
  if (wrong.length) throw new Error(`nobody knows ${wrong.join(', ')}`)
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 2)) }, worker))
  // what stands on buttons, and the name of the game
  if (!ask.length || ask.includes('icons')) await Bun.spawn([process.execPath, `${import.meta.dir}/icons.ts`], { stdout: 'inherit', stderr: 'inherit' }).exited
  // shadows come last: they need everything that stands there
  if (!ask.length || ask.some((id) => !ids.includes(id) && id !== 'icons')) await ground(`${OUT}/village`)
}
