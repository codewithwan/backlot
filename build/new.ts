/** `backlot new`: a game that runs, from template/ or from another game. The same template is the repository backlot-template on GitHub. */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { follow } from './cache'
import { ours, SOURCE } from './engine'
import { copy } from './example'
import { BACKLOT, VERSION } from './project'

const title = (s: string) =>
  s
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ')
const shortOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'game'
const idOf = (name: string) => `game.${shortOf(name).replaceAll('-', '')}`
type Tree = Record<string, any>
/** The two files that say who a game is. `backlot` = where package.json takes Backlot from. */
function sign(to: string, name: string, backlot: string, more: (own: Tree, pack: Tree) => void = () => {}) {
  const [own, pack] = ['backlot.json', 'package.json'].map((f): Tree =>
    JSON.parse(readFileSync(join(to, f), 'utf8')),
  )
  Object.assign(own, { name, id: idOf(name) })
  pack.name = shortOf(name)
  pack.dependencies = { ...pack.dependencies, backlot }
  more(own, pack)
  writeFileSync(join(to, 'backlot.json'), JSON.stringify(own, null, 2) + '\n')
  writeFileSync(join(to, 'package.json'), JSON.stringify(pack, null, 2) + '\n')
}
/** The files of another game, under a name of its own and at its first version. */
export function fillFrom(from: string, to: string, name: string, backlot: string) {
  const told = copy(from, to, { name, id: idOf(name) })
  sign(to, name, backlot, (own, pack) => {
    pack.version = '0.1.0'
    if (own.version) own.version = '0.1.0'
  })
  return told
}
/** Its files, with the name of this game in them. */
export function fill(to: string, name: string, backlot: string) {
  cpSync(join(BACKLOT, 'template'), to, {
    recursive: true,
    filter: (f) => !/[\\/](node_modules|\.backlot|\.lens|bun\.lock)$/.test(f),
  })
  sign(to, name, backlot)
  for (const file of ['README.md', 'src/App.tsx']) {
    const at = join(to, file)
    writeFileSync(
      at,
      readFileSync(at, 'utf8').replaceAll('New Game', () => name.replace(/['`\\]/g, '\u2019')),
    )
  }
}
/** While somebody works on Backlot itself, a new game uses it as it lies there: everything else is installed, and Backlot is a link. */
async function beside(to: string, install: () => Promise<void>) {
  const at = join(to, 'package.json'),
    was = readFileSync(at, 'utf8'),
    d = JSON.parse(was)
  delete d.dependencies.backlot
  writeFileSync(at, JSON.stringify(d))
  try {
    await install()
  } finally {
    writeFileSync(at, was)
  }
  symlinkSync(BACKLOT, join(to, 'node_modules/backlot'), 'junction')
  mkdirSync(join(to, 'node_modules/.bin'), { recursive: true })
  symlinkSync(join(BACKLOT, 'cli.ts'), join(to, 'node_modules/.bin/backlot'))
}
export async function make(words: string[]) {
  const i = words.indexOf('--from'),
    from = i < 0 ? null : words[i + 1],
    [folder, name] = i < 0 ? words : words.toSpliced(i, 2)
  if (!folder || folder.startsWith('-') || from === undefined)
    throw new Error('where? backlot new my-game ["My Game"] [--from the-folder-of-another-game]')
  const to = resolve(folder)
  if (existsSync(to) && readdirSync(to).length) throw new Error(`${to} is not empty`)
  const called = name ?? title(basename(to)),
    source = ours() ? `file:${BACKLOT}` : `${SOURCE}#v${VERSION}`,
    told = from ? fillFrom(from, to, called, source) : (fill(to, called, source), null)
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
  // from here on git asks whether a message says what kind of change it is
  await run('git', 'config', 'core.hooksPath', '.githooks')
  if (told)
    console.log(
      `\nThe old name was changed in ${['backlot.json', 'package.json', ...told].join(', ')}. In pictures, and where it is written in another way, it is yours to change.`,
    )
  console.log(
    `\n${to} is ready:\n  cd ${folder}\n  bun run studio    the Studio\n  bun run dev       the game in its own window`,
  )
}
