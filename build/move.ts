/** After an update: brings a game along. For every version that needs something changed there is a file `moves/<version>.ts` whose default export
    gets the game; those after the version it had before are run in order. */
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { later } from '../deeds/versions'
import { type Project, BACKLOT } from './project'

export function due(files: string[], from: string) {
  return files
    .map((f) => f.replace(/\.ts$/, ''))
    .filter((v) => /^\d+\.\d+\.\d+$/.test(v) && later(v, from))
    .sort((a, b) => (later(a, b) ? 1 : -1))
}
export async function move(p: Project, from = '0.0.0') {
  const dir = join(BACKLOT, 'moves')
  if (!existsSync(dir)) return
  for (const v of due(readdirSync(dir), from)) {
    const { default: go } = (await import(join(dir, `${v}.ts`))) as {
      default: (p: Project) => string | Promise<string>
    }
    console.log(`${v}: ${await go(p)}`)
  }
}
