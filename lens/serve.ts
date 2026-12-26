/** The project's own page, served for as long as Lens needs it, on a port of its own: whatever is already running is left alone. */
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { wait } from './chrome'

export type Settings = {
  /** The folder with the page, and what starts it; {port} is filled in. */
  dir: string
  start: string
  /** Where on that page Lens finds its door, and where the project can be played. */
  page: string
  room?: string
  /** An expression that is true as soon as the room can be played in. */
  ready?: string
  /** What tries many worlds and prints one line of JSON for each. */
  seeds?: string
}
export const ROOT = process.cwd()
const read = (file: string) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null)
/** For a page of one's own: from lens.json, or what backlot.json calls `lens`. Otherwise a game made with Backlot shows its Studio, and there is
    nothing to write. */
export function settings(root = ROOT): Settings {
  const game = read(join(root, 'backlot.json')) as { lens?: Settings } | null,
    own = (read(join(root, 'lens.json')) as Settings | null) ?? game?.lens
  if (own) return own
  if (!game) throw new Error('no lens.json here: see docs/LENS.md')
  return {
    ...{
      dir: '.',
      start: `${process.execPath} ${join(import.meta.dirname, '../cli.ts')} serve --port {port}`,
    },
    ...{ page: '/studio#film', room: '/', ready: "document.querySelector('canvas')" },
  }
}
const free = () =>
  new Promise<number>((done) => {
    const s = createServer()
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port
      s.close(() => done(port))
    })
  })
/** The address, and how to stop it. LENS_URL uses a server that is already there. */
export async function serve(q: Settings, root = ROOT): Promise<{ url: string; stop: () => Promise<void> }> {
  if (process.env.LENS_URL) return { url: process.env.LENS_URL.replace(/\/$/, ''), stop: async () => {} }
  const port = await free(),
    url = `http://localhost:${port}`,
    run = Bun.spawn(q.start.replace('{port}', `${port}`).split(' '), {
      cwd: join(root, q.dir),
      stdout: 'ignore',
      stderr: 'pipe',
    }),
    stop = async () => {
      run.kill()
      await run.exited
    }
  for (let i = 0; i < 120; i++) {
    if (run.exitCode !== null)
      throw new Error(`the page did not start: ${await new Response(run.stderr).text()}`)
    if (
      await fetch(url).then(
        (r) => r.ok,
        () => false,
      )
    )
      return { url, stop }
    await wait(250)
  }
  await stop()
  throw new Error('the page did not start within half a minute')
}
