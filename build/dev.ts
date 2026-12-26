/** Working on a game: one window of our own engine that stays where it is. Every change is packed and plays in that window by itself, from where the
    player was. It never comes to the front. Everything it says is also in the file dev/game.log beside everything built. */
import { appendFileSync, existsSync, mkdirSync, watch, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { engine } from './engine'
import { pack } from './pack'
import type { Project } from './project'

const clock = () => new Date().toTimeString().slice(0, 8)
export const logOf = (p: Project) => join(p.out, 'dev/game.log')

export async function dev(p: Project) {
  const own = join(p.out, 'dev'),
    game = join(own, 'game/game.js'),
    saves = join(own, 'saves')
  mkdirSync(saves, { recursive: true })
  writeFileSync(logOf(p), '')
  const say = (line: string) => {
    console.log(line)
    appendFileSync(logOf(p), `${clock()} ${line}\n`)
  }
  const hear = async (from: ReadableStream<Uint8Array>) => {
    const text = new TextDecoder()
    let rest = ''
    for await (const part of from) {
      const lines = (rest + text.decode(part, { stream: true })).split('\n')
      rest = lines.pop()!
      lines.filter(Boolean).forEach(say)
    }
  }
  const exe = await engine(say)
  await pack(p, game)
  // a save of its own: trying something out never touches the real game
  const run = Bun.spawn([exe, '--game', game, '--assets', p.assets, '--dev', '--saves', saves], {
    stdout: 'pipe',
    stderr: 'pipe',
  })
  void hear(run.stdout)
  void hear(run.stderr)
  follow(p, async () => {
    try {
      await pack(p, game)
    } catch (e) {
      // the window goes on with what it has
      say(`not packed: ${e instanceof Error ? e.message : e}`)
    }
  })
  // closed from elsewhere: the window goes with us
  process.on('SIGTERM', () => run.kill())
  say('Change something and it plays here. Close the window to stop.')
  return run.exited
}
/** Calls `make` a moment after the last change, and never twice at the same time. */
function follow(p: Project, make: () => Promise<void>) {
  let wait: Timer | null = null,
    busy = false,
    again = false
  const go = async () => {
    if (busy) return void (again = true)
    busy = true
    await make()
    busy = false
    if (again) ((again = false), void go())
  }
  const dirs = [p.at('src'), p.assets, ...(p.s.entry ? [dirname(p.at(p.s.entry))] : [])]
  for (const dir of new Set(dirs))
    if (existsSync(dir))
      watch(dir, { recursive: true }, (_, name) => {
        if (!name || /(^|[\\/])(\.|node_modules)/.test(name)) return
        if (wait) clearTimeout(wait)
        wait = setTimeout(() => void go(), 250)
      })
}
