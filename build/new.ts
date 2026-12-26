/** `rakit new`: a game that runs, from template/. The same folder is the repository rakit-template on GitHub. */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { follow } from './cache'
import { ours, SOURCE } from './engine'
import { RAKIT, VERSION } from './project'

const title = (s: string) =>
  s
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
/** Its files, with the name of this game in them. `rakit` = where package.json takes Rakit from. */
export function fill(to: string, name: string, rakit: string) {
  const short =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'game'
  cpSync(join(RAKIT, 'template'), to, {
    recursive: true,
    filter: (f) => !/[\\/](node_modules|\.rakit|\.lens|bun\.lock)$/.test(f),
  })
  const edit = (file: string, change: (d: Record<string, any>) => void) => {
    const at = join(to, file),
      d = JSON.parse(readFileSync(at, 'utf8'))
    change(d)
    writeFileSync(at, JSON.stringify(d, null, 2) + '\n')
  }
  edit('rakit.json', (d) => Object.assign(d, { name, id: `game.${short.replaceAll('-', '')}` }))
  edit('package.json', (d) => {
    d.name = short
    d.dependencies.rakit = rakit
  })
  for (const file of ['README.md', 'src/App.tsx']) {
    const at = join(to, file)
    writeFileSync(
      at,
      readFileSync(at, 'utf8').replaceAll('New Game', () => name.replace(/['`\\]/g, '\u2019')),
    )
  }
  return short
}
/** While somebody works on Rakit itself, a new game uses it as it lies there: everything else is installed, and Rakit is a link. */
async function beside(to: string, install: () => Promise<void>) {
  const at = join(to, 'package.json'),
    was = readFileSync(at, 'utf8'),
    d = JSON.parse(was)
  delete d.dependencies.rakit
  writeFileSync(at, JSON.stringify(d))
  try {
    await install()
  } finally {
    writeFileSync(at, was)
  }
  symlinkSync(RAKIT, join(to, 'node_modules/rakit'), 'junction')
  mkdirSync(join(to, 'node_modules/.bin'), { recursive: true })
  symlinkSync(join(RAKIT, 'cli.ts'), join(to, 'node_modules/.bin/rakit'))
}
export async function make([folder, name]: string[]) {
  if (!folder || folder.startsWith('-')) throw new Error('where? rakit new my-game ["My Game"]')
  const to = resolve(folder)
  if (existsSync(to) && readdirSync(to).length) throw new Error(`${to} is not empty`)
  fill(to, name ?? title(basename(to)), ours() ? `file:${RAKIT}` : `${SOURCE}#v${VERSION}`)
  const run = async (...cmd: string[]) => {
    const p = Bun.spawn(cmd, { cwd: to, stdout: 'inherit', stderr: 'inherit' })
    if (await p.exited) throw new Error(`${cmd.join(' ')} did not work`)
  }
  await run('git', 'init', '--quiet', '-b', 'main')
  if (ours()) await beside(to, () => run(process.execPath, 'install'))
  else {
    await follow(SOURCE, to)
    await run(process.execPath, 'install')
  }
  console.log(
    `\n${to} is ready:\n  cd ${folder}\n  bun run studio    the Studio\n  bun run dev       the game in its own window`,
  )
}
