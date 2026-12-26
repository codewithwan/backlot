/** Pictures of the game without a window, so nobody at this computer is disturbed. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { engine } from './engine'
import { pack } from './pack'
import type { Project } from './project'

export type Look = {
  /** Such as 1280x800. */ size?: string
  /** Pictures before the one that is kept: 60 are a second. */ frames?: number
  /** Script with `globalThis.test = (n) => ...`, called before every picture. `press('Play')`, `key('KeyW', true)` are there. */
  script?: string
  /** What was packed last time is good enough. */ ready?: boolean
  /** Saves to begin with, by name. */ saves?: Record<string, string>
}
/** What a script can do without knowing anything about the page. */
export const HELP = `
globalThis.press ??= (words) => {
  const all = [...document.querySelectorAll('button')],
    b = all.find((e) => (e.textContent || e.getAttribute('aria-label') || '').trim() === words)
  if (!b) throw new Error('no button "' + words + '", only: ' + all.map((e) => e.textContent.trim()).join(', '))
  b.click()
};
globalThis.key ??= (code, down) => input('key', code, down, false);
`
/** The answer of the program: what it said, and whether anything went wrong. */
export async function start(exe: string, words: string[]) {
  const p = Bun.spawn([exe, ...words], { stdout: 'pipe', stderr: 'pipe' }),
    [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()])
  return { out, err, code: await p.exited }
}
export async function look(p: Project, q: Look = {}) {
  const dir = join(p.out, 'look'),
    game = join(dir, 'game/game.js'),
    size = q.size ?? '1280x800',
    saves = join(dir, 'saves'),
    to = join(dir, `${size}.png`)
  if (!/^\d{2,4}x\d{2,4}$/.test(size)) throw new Error('a size is such as 1280x800')
  if (!q.ready || !(await Bun.file(game).exists())) await pack(p, game)
  rmSync(saves, { recursive: true, force: true })
  mkdirSync(saves, { recursive: true })
  for (const [name, text] of Object.entries(q.saves ?? {})) writeFileSync(join(saves, `${name}.json`), text)
  const words = ['--game', game, '--assets', p.assets, '--saves', saves, '--size', size]
  words.push('--shot', to, '--frames', `${Math.min(20000, Math.max(1, Math.round(q.frames ?? 90)))}`)
  if (q.script) {
    const file = join(dir, 'script.js')
    writeFileSync(file, HELP + q.script)
    words.push('--test', file)
  }
  const { out, err, code } = await start(await engine(), words),
    says = `${out}${err}`.replace(/^seen: .*\n?/gm, '').trim()
  if (code) throw new Error(`no picture\n${says}`)
  return { file: to, says, wrong: err.trim() }
}
