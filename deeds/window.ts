/** The game in a window of its own, opened from the Studio or by an AI. It plays every change by itself, as `backlot dev` does. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Project, BACKLOT } from '../build/project'
import type { Deed } from './deed'

const note = (p: Project) => join(p.out, 'dev/window.json')
/** The window that we opened, if it is still there. */
export function open(p: Project): number | null {
  if (!existsSync(note(p))) return null
  const { pid } = JSON.parse(readFileSync(note(p), 'utf8')) as { pid: number }
  try {
    process.kill(pid, 0)
    // a number is given to another program sooner or later
    const now = Bun.spawnSync(['ps', '-o', 'command=', '-p', `${pid}`]).stdout.toString()
    if (process.platform === 'win32' || now.includes('cli.ts')) return pid
  } catch {
    /* it was closed */
  }
  rmSync(note(p), { force: true })
  return null
}
export const WINDOW: Deed[] = [
  {
    name: 'window',
    about:
      'Opens the game in a real window on the screen of whoever works here, where every change plays at once; with `close` it goes away again. An AI only does this when it was asked to: `look` disturbs nobody.',
    asks: { close: { kind: 'boolean', about: 'Close it.' } },
    does: 'writes',
    run(p, { close }) {
      const pid = open(p)
      if (close) {
        if (pid) process.kill(pid)
        rmSync(note(p), { force: true })
        return { text: pid ? 'closed' : 'there is no window that was opened from here' }
      }
      if (pid) return { text: 'it is open already' }
      const run = Bun.spawn([process.execPath, join(BACKLOT, 'cli.ts'), 'dev'], {
        ...{ cwd: p.root, stdin: 'ignore', stdout: 'ignore', stderr: 'ignore' },
      })
      // whoever opened it may leave: the window stays
      run.unref()
      mkdirSync(join(p.out, 'dev'), { recursive: true })
      writeFileSync(note(p), JSON.stringify({ pid: run.pid }))
      return { text: 'opening; what it says is in `log`' }
    },
  },
]
