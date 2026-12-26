/** Starts the Studio of a game. A game may have a vite.config.ts of its own; without one everything is here. */
import react from '@vitejs/plugin-react'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'
import type { Project } from '../../build/project'
import { backlot } from './plugin'

export const PORT = 5200
const note = (p: Project) => join(p.out, 'studio.json')
/** The address of a Studio of this game that is running already. */
export async function running(p: Project): Promise<string | null> {
  if (!existsSync(note(p))) return null
  const { url, root } = JSON.parse(readFileSync(note(p), 'utf8')) as { url: string; root: string }
  if (root !== p.root) return null
  return fetch(`${url}/studio`).then(
    async (r) => (r.ok && (await r.text()).includes('name="backlot"') ? url : null),
    () => null,
  )
}
export async function serve(p: Project, { port = PORT, strict = false } = {}) {
  const server = await createServer({
    ...{ root: p.root, configFile: false, clearScreen: false, logLevel: 'warn' },
    plugins: [react(), backlot({ from: p.root })],
    // only for this computer
    server: { port, strictPort: strict, host: '127.0.0.1' },
    cacheDir: join(p.out, 'vite'),
  })
  await server.listen()
  const at = (server.httpServer!.address() as { port: number }).port,
    url = `http://127.0.0.1:${at}`
  if (!strict) {
    mkdirSync(p.out, { recursive: true })
    writeFileSync(note(p), JSON.stringify({ url, root: p.root }))
  }
  return { url, stop: () => server.close() }
}
