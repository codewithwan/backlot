/** Puts the finished program, the packed game and its pictures and sounds together, the way this system wants an app to be:
    a .dmg on a Mac, an installer and a .zip on Windows, a .deb and a .tar.gz on Linux. Run by `backlot build`. */
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dmg as makeDmg } from './dmg'
import { dressed, engine } from './engine'
import { icons } from './icons'
import { type Project, BACKLOT } from './project'

const CPU = process.arch === 'arm64' ? 'arm64' : 'x64'
type Words = Record<string, string>
type Job = { p: Project; game: string; icons: string; form: (name: string, more?: Words) => string }

function run(...cmd: string[]) {
  const p = Bun.spawnSync(cmd, { stdout: 'pipe', stderr: 'pipe' })
  if (p.exitCode) throw new Error(`${cmd.join(' ')}\n${p.stdout}${p.stderr}`)
}
export const sizeOf = (p: string): number =>
  statSync(p).isDirectory() ? readdirSync(p).reduce((a, n) => a + sizeOf(join(p, n)), 0) : statSync(p).size

const NETWORK = 'NSLocalNetworkUsageDescription'
/** What a sentence may not contain where it goes: a new line would begin another rule. */
const line = (s: string) => s.replace(/[\r\n"]+/g, ' ').trim()
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
/** The forms with everything about the game filled in; {WORDS} in large letters. */
export function forms(p: Project) {
  const { s } = p,
    all: Words = {
      ...{ NAME: line(s.name), ID: s.id, SHORT: p.short, VERSION: p.version },
      ...{ ABOUT: line(s.about ?? s.name), AUTHOR: line(s.author ?? s.name), GENRE: s.genre ?? 'ActionGame' },
      NETWORK: s.network ? `<key>${NETWORK}</key><string>${xml(line(s.network))}</string>` : '',
    }
  return (name: string, more: Words = {}) => {
    const own = s.forms ? p.at(s.forms, name) : '',
      text = readFileSync(own && existsSync(own) ? own : join(BACKLOT, 'build/forms', name), 'utf8')
    return Object.entries({ ...all, ...more }).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), text)
  }
}
/** Everything the program reads, from these folders, without what the game leaves out. */
export function fill(p: Project, to: string, from: string[]) {
  const leave = ['\\.DS_Store$', '\\.md$', ...(p.s.leaveOut ?? [])].map((r) => new RegExp(r))
  mkdirSync(to, { recursive: true })
  for (const dir of from)
    if (existsSync(dir))
      cpSync(dir, to, {
        recursive: true,
        filter: (f) => !leave.some((r) => r.test(f.replaceAll('\\', '/'))),
      })
}
const cover = (p: Project, name: string) => {
  const f = p.s.covers ? p.at(p.s.covers, name) : ''
  return f && existsSync(f) ? f : null
}
async function mac(j: Job) {
  const { p, form } = j,
    { name } = p.s,
    stage = join(p.out, 'stage'),
    app = join(stage, `${name}.app`),
    inside = join(app, 'Contents'),
    icon = join(j.icons, 'icon.icns'),
    to = [join(p.out, `${name}.app`), join(p.out, `${name}-${p.version}-mac-${CPU}.dmg`)]
  mkdirSync(join(inside, 'MacOS'), { recursive: true })
  cpSync(await engine(), join(inside, 'MacOS', name))
  fill(p, join(inside, 'Resources'), [j.game, p.assets])
  cpSync(icon, join(inside, 'Resources/icon.icns'))
  writeFileSync(join(inside, 'Info.plist'), form('Info.plist'))
  // signed by nobody in particular: enough to start on the machine it was made on, see docs/BUILDS.md
  run('codesign', '--force', '--deep', '--sign', '-', app)
  symlinkSync('/Applications', join(stage, 'Applications'))
  makeDmg(name, stage, cover(p, 'dmg.tiff'), icon, to[1])
  rmSync(to[0], { recursive: true, force: true })
  cpSync(app, to[0], { recursive: true, verbatimSymlinks: true })
  return to
}
/** What the installer for Windows shows, if the game has pictures for it. */
function covers(p: Project) {
  const [side, head] = ['side.bmp', 'head.bmp'].map((f) => cover(p, f)),
    lines: string[] = []
  if (side) for (const un of ['', 'UN']) lines.push(`!define MUI_${un}WELCOMEFINISHPAGE_BITMAP "${side}"`)
  if (head) {
    lines.push('!define MUI_HEADERIMAGE', '!define MUI_HEADERIMAGE_RIGHT')
    for (const un of ['', 'UN']) lines.push(`!define MUI_HEADERIMAGE_${un}BITMAP "${head}"`)
  }
  return lines.join('\n')
}
async function windows(j: Job) {
  const { p, form } = j,
    { name } = p.s,
    stage = join(p.out, 'stage', name),
    to = ['.zip', '-setup.exe'].map((end) => join(p.out, `${name}-${p.version}-windows-${CPU}${end}`)),
    icon = join(j.icons, 'icon.ico')
  fill(p, join(stage, 'game'), [j.game, p.assets])
  cpSync(await dressed(icon, name), join(stage, `${name}.exe`))
  cpSync(icon, join(stage, 'icon.ico'))
  const zip = `Compress-Archive -Force -Path '${stage}' -DestinationPath '${to[0]}'`
  run('powershell', '-NoProfile', '-Command', zip)
  const script = join(p.out, 'setup.nsi'),
    size = sizeOf(stage),
    how = { FROM: stage, TO: to[1], KB: `${Math.ceil(size / 1024)}`, MB: `${Math.ceil(size / 1e6)}` }
  writeFileSync(script, form('setup.nsi', { ...how, COVERS: covers(p) }))
  const nsis = 'C:/Program Files (x86)/NSIS/makensis.exe'
  run(existsSync(nsis) ? nsis : 'makensis', '/V2', script)
  return [stage, ...to]
}
async function linux(j: Job) {
  const { p, form } = j,
    { short } = p,
    stage = join(p.out, 'stage'),
    name = `${short}-${p.version}-linux-${CPU}`,
    [loose, deb] = [name, 'deb'].map((d) => join(stage, d)),
    to = ['.deb', '.tar.gz'].map((end) => join(p.out, name + end)),
    exe = await engine()
  const write = (file: string, text: string, how = 0o644) => {
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, text)
    chmodSync(file, how)
  }
  const lay = (root: string) => {
    fill(p, join(root, 'share', short), [j.game, p.assets])
    cpSync(exe, join(root, 'bin', short))
    chmodSync(join(root, 'bin', short), 0o755)
    cpSync(join(j.icons, '128x128.png'), join(root, `share/icons/hicolor/128x128/apps/${short}.png`))
    write(join(root, `share/applications/${short}.desktop`), form('app.desktop'))
  }
  lay(join(deb, 'usr'))
  const kb = `${Math.ceil(sizeOf(join(deb, 'usr')) / 1024)}`
  write(join(deb, 'DEBIAN/control'), form('control', { ARCH: CPU === 'x64' ? 'amd64' : 'arm64', KB: kb }))
  run('dpkg-deb', '--build', '--root-owner-group', deb, to[0])
  lay(loose)
  write(join(loose, 'install.sh'), form('install.sh'), 0o755)
  run('tar', '-czf', to[1], '-C', stage, name)
  return [loose, ...to]
}
/** `game` = the folder with the sealed script. Gives back what was made, with its size in MB. */
export async function bundle(p: Project, game: string) {
  const make = { darwin: mac, win32: windows, linux }[process.platform as 'darwin' | 'win32' | 'linux'],
    stage = join(p.out, 'stage')
  if (!make) throw new Error(`no app can be made on ${process.platform}`)
  rmSync(stage, { recursive: true, force: true })
  const files = await make({ p, game, icons: icons(p), form: forms(p) }),
    made = files.map((file) => ({ file, mb: sizeOf(file) / 1e6 })),
    most = p.s.most ?? Infinity
  for (const { file, mb } of made)
    if (mb > most) throw new Error(`${file} is ${mb.toFixed(1)} MB, over ${most}`)
  if (process.platform === 'darwin') rmSync(stage, { recursive: true, force: true })
  return made
}
