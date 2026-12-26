/** A new version of Backlot. Run: bun run release 0.2.0
 *
 *  Before: write what is new under "## 0.2.0" in CHANGELOG.md. It then checks and tests everything, builds the engine for this kind of computer,
 *  writes down what the finished file has to be (engine/ready.json), commits, tags and pushes, puts the engine into a release on GitHub, and
 *  brings the template repository up to date. With `--dry` nothing leaves this computer and nothing is committed. */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { engine, fileName, hashOf, KIND, REPO, SOURCE } from '../build/engine'
import { fill } from '../build/new'
import { news, triple } from '../deeds/versions'

const ROOT = join(import.meta.dirname, '..'),
  TEMPLATE = `${REPO}-template`,
  [to = ''] = process.argv.slice(2),
  dry = process.argv.includes('--dry')

async function run(cmd: string[], cwd = ROOT) {
  const p = Bun.spawn(cmd, { cwd, stdout: 'inherit', stderr: 'inherit' })
  if (await p.exited) throw new Error(`${cmd.slice(0, 4).join(' ')} did not work: nothing after it was done`)
}
const out = (cmd: string[], cwd = ROOT) => Bun.spawnSync(cmd, { cwd }).stdout.toString().trim()
const write = (file: string, change: (t: string) => string) =>
  writeFileSync(join(ROOT, file), change(readFileSync(join(ROOT, file), 'utf8')))

/** The version stands in the package, the engine and the template. */
function number() {
  write('package.json', (t) => t.replace(/"version": ".*?"/, `"version": "${to}"`))
  write('engine/Cargo.toml', (t) => t.replace(/^version = ".*?"/m, `version = "${to}"`))
  write('engine/Cargo.lock', (t) => t.replace(/(name = "backlot-engine"\nversion = )".*?"/, `$1"${to}"`))
  write('template/package.json', (t) => t.replace(/backlot\.git#v[\d.]+/, `backlot.git#v${to}`))
}
/** The same files as in template/, in a repository of their own that GitHub offers as a template. */
export async function mirror(version: string, send: boolean) {
  const dir = join(mkdtempSync(join(tmpdir(), 'backlot-')), 'template')
  if (send) await run(['gh', 'repo', 'clone', TEMPLATE, dir, '--', '--quiet'])
  else mkdirSync(dir)
  for (const n of readdirSync(dir)) if (n !== '.git') rmSync(join(dir, n), { recursive: true })
  fill(dir, 'New Game', `${SOURCE}#v${version}`)
  if (!send) return dir
  await run(['git', 'add', '-A'], dir)
  if (!out(['git', 'status', '--porcelain'], dir)) return dir
  await run(['git', 'commit', '--quiet', '-m', `chore(release): the template of Backlot ${version}`], dir)
  await run(['git', 'push', '--quiet', 'origin', 'HEAD:main'], dir)
  return dir
}
async function release() {
  if (!triple(to)) throw new Error('which version? bun run release 0.2.0')
  const notes = news(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'), '0.0.0', to).split(/^(?=## )/m)[0]
  if (!notes?.startsWith(`## ${to}`))
    throw new Error(`CHANGELOG.md does not begin with "## ${to}": what is new?`)
  if (out(['git', 'tag', '--list', `v${to}`])) throw new Error(`v${to} was released already`)
  if (!dry && out(['git', 'branch', '--show-current']) !== 'main') throw new Error('only from main')
  number()
  await run([process.execPath, 'run', 'check'])
  await run([process.execPath, 'test', 'test'])
  const exe = await engine(console.log),
    dist = join(ROOT, 'dist'),
    file = join(dist, fileName())
  mkdirSync(dist, { recursive: true })
  if (existsSync(file)) rmSync(file)
  cpSync(exe, file)
  writeFileSync(join(ROOT, 'engine/ready.json'), JSON.stringify({ [KIND]: hashOf(file) }, null, 2) + '\n')
  if (dry) return console.log(`ready: ${file}\nthe template: ${await mirror(to, false)}`)
  await run(['git', 'add', '-A'])
  await run(['git', 'commit', '--quiet', '-m', `chore(release): ${to}`])
  await run(['git', 'tag', '-a', `v${to}`, '-m', `Backlot ${to}`])
  await run(['git', 'push', '--quiet', 'origin', 'main', `v${to}`])
  await run([
    'gh',
    'release',
    'create',
    `v${to}`,
    file,
    '--repo',
    REPO,
    '--title',
    `Backlot ${to}`,
    '--notes',
    notes,
  ])
  await mirror(to, true)
  console.log(`Backlot ${to} is out`)
}
if (import.meta.main)
  release().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
