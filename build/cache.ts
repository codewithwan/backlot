/** Bun keeps one copy of a git repository for all games, and later asks it only for the newest work and not for new tags: a version released after
    the first install would never be found. So our copy, and no other, is told once to bring the tags along. */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const TAGS = '+refs/tags/*:refs/tags/*'
/** Where Bun keeps what it has fetched. Nothing when it cannot say. */
async function place(cwd: string) {
  const p = Bun.spawn([process.execPath, 'pm', 'cache'], { cwd, stdout: 'pipe', stderr: 'ignore' }),
    said = (await new Response(p.stdout).text()).trim()
  return (await p.exited) ? '' : said
}
/** `from` is the address in package.json, without the version. True when a copy was told. */
export async function follow(from: string, cwd: string, cache?: string) {
  const at = cache ?? (await place(cwd)),
    url = from.replace(/^git\+/, '')
  let told = false
  if (!at || !existsSync(at)) return told
  for (const name of readdirSync(at).filter((n) => n.endsWith('.git'))) {
    const file = join(at, name, 'config'),
      text = existsSync(file) ? readFileSync(file, 'utf8') : ''
    if (!text.split('\n').some((l) => l.trim() === `url = ${url}`) || text.includes(TAGS)) continue
    for (const what of ['+refs/heads/*:refs/heads/*', TAGS])
      Bun.spawnSync(['git', 'config', '--file', file, '--add', 'remote.origin.fetch', what])
    told = true
  }
  return told
}
