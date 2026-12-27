/** The finished program for this computer. While somebody works on Backlot itself it is built here; a game takes the one that belongs to its version:
    from this computer, from the release on GitHub, or built once with cargo. */
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { follow } from './cache'
import { BACKLOT, VERSION } from './project'

const ENGINE = join(BACKLOT, 'engine'),
  EXE = process.platform === 'win32' ? 'backlot.exe' : 'backlot',
  HOME = process.env.BACKLOT_HOME ?? join(homedir(), '.backlot'),
  /** Written by tools/release.ts before a version is tagged: what a downloaded program has to be. */
  HASHES = join(ENGINE, 'ready.json')
export const REPO = 'codewithwan/backlot'
/** For package.json. With `www`, because Bun takes plain github.com for a public repository and asks for no sign-in: so git does it, with the
    sign-in it has. */
export const SOURCE = `git+https://www.github.com/${REPO}.git`
/** Which of the finished programs this computer needs. */
export const KIND = `${process.platform}-${process.arch}`
export const fileName = (kind = KIND) => `backlot-${kind}${kind.startsWith('win32') ? '.exe' : ''}`
export const hashOf = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

/** Backlot was cloned to work on it, and not installed by a game. */
export const ours = () => existsSync(join(BACKLOT, '.git'))

async function cargo(target: string, env: Record<string, string> = {}) {
  if (!Bun.which('cargo'))
    throw new Error(
      'there is no finished engine for this computer, and no Rust to build one: https://rustup.rs',
    )
  const p = Bun.spawn(['cargo', 'build', '--release', '--locked', '--quiet'], {
    cwd: ENGINE,
    // the names of the folders here do not belong into a program that goes to players
    env: {
      ...process.env,
      CARGO_TARGET_DIR: target,
      RUSTFLAGS: `--remap-path-prefix=${homedir()}=/build`,
      ...env,
    },
    ...{ stdout: 'inherit', stderr: 'inherit' },
  })
  if (await p.exited) throw new Error('the engine could not be built')
  return join(target, 'release', EXE)
}
/** From the release of this version. False when there is none for this computer. */
async function fetched(to: string) {
  const hashes = existsSync(HASHES)
    ? (JSON.parse(readFileSync(HASHES, 'utf8')) as Record<string, string>)
    : {}
  if (!hashes[KIND]) return false
  const url = `https://github.com/${REPO}/releases/download/v${VERSION}/${fileName()}`,
    got = await fetch(url).catch(() => null)
  if (!got?.ok) return false
  await Bun.write(`${to}.new`, await got.arrayBuffer())
  if (hashOf(`${to}.new`) !== hashes[KIND])
    throw new Error(`the engine that came from ${REPO} is not the one that was released: it is not used`)
  chmodSync(`${to}.new`, 0o755)
  renameSync(`${to}.new`, to)
  return true
}
/** The path of the program. `say` tells somebody who waits why it takes a moment. */
export async function engine(say: (words: string) => void = () => {}): Promise<string> {
  if (process.env.BACKLOT_ENGINE) return process.env.BACKLOT_ENGINE
  if (ours()) {
    const exe = join(ENGINE, 'target/release', EXE)
    if (existsSync(exe) && !newer(exe)) return exe
    // who only wants to try it has no Rust: then it is the one of the last version
    if (Bun.which('cargo')) {
      say('building the engine')
      return cargo(join(ENGINE, 'target'))
    }
  } else await follow(SOURCE, BACKLOT)
  const dir = join(HOME, 'engine', VERSION),
    exe = join(dir, EXE)
  if (existsSync(exe)) return exe
  mkdirSync(dir, { recursive: true })
  say(`fetching the engine ${VERSION} for ${KIND}`)
  if (await fetched(exe)) return exe
  say('there is none: building it once, which takes a minute or two')
  const made = await cargo(join(HOME, 'target'))
  await Bun.write(exe, Bun.file(made))
  chmodSync(exe, 0o755)
  return exe
}
/** Something in the engine was changed after this program was made. */
function newer(exe: string) {
  const when = statSync(exe).mtimeMs,
    files = ['src/**/*', 'fonts/*', 'Cargo.*', 'build.rs'].flatMap((g) => [
      ...new Bun.Glob(g).scanSync(ENGINE),
    ])
  return files.some((f) => statSync(join(ENGINE, f)).mtimeMs > when)
}
/** On Windows the icon and the name are part of the program, so a finished game gets one of its own. */
export const dressed = (icon: string, name: string) =>
  cargo(ours() ? join(ENGINE, 'target') : join(HOME, 'target'), { BACKLOT_ICON: icon, BACKLOT_NAME: name })
