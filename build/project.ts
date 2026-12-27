/** The game somebody is working on: `backlot.json`, and where everything of it lies. */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** The folder of Backlot itself. */
export const BACKLOT = resolve(import.meta.dirname, '..')
export const VERSION: string = JSON.parse(readFileSync(join(BACKLOT, 'package.json'), 'utf8')).version

/** What may stand in backlot.json. Only the first two are needed. docs/GAMES.md explains every one. */
export type Settings = {
  /** As players read it. */ name: string
  /** The folder with the saves of a player, such as org.example.mygame. Never change it once somebody has played. */ id: string
  version?: string
  about?: string
  author?: string
  /** One kind of the freedesktop.org list, for Linux. */ genre?: string
  /** Behind everything before the first picture. */ back?: string
  /** What React shows: a file with a default export. */ app?: string
  /** Instead of `app`: a start of one's own for the engine, that calls `play`. */ entry?: string
  /** Style sheets, later ones win. */ styles?: string[]
  /** Pictures, sounds and models. */ assets?: string
  /** Files in there that players do not get, as regular expressions. */ leaveOut?: string[]
  /** What the Studio shows. */ studio?: string
  /** A JSON file with the screens of the game and how one gets to them, for the room Screens: see docs/STUDIO.md. */ screens?: string
  /** JSON files whose numbers, colours and switches can be set in the Studio. */ values?: string[]
  /** A PNG of 1024 by 1024. */ icon?: string
  /** Icons that are ready: icon.icns, icon.ico, 128x128.png. */ icons?: string
  /** Pictures for the installers: dmg.tiff, side.bmp, head.bmp. */ covers?: string
  /** Forms of one's own in place of those in build/forms. */ forms?: string
  /** The second drawing of the splash. */ mark?: string
  /** Why the game talks to other computers on the Wi-Fi. Without it a Mac is not asked. */ network?: string
  /** A file that makes things before the game is packed: its default export gets (game folder, where to). */ ahead?: string
  /** Where everything built goes. */ out?: string
  /** A walk through the menus, see build/walk.ts. */ walk?: Walk
  /** What `backlot test` and `backlot check` run besides our own. */ test?: string
  check?: string
  /** The finished game never takes more, in MB. */ most?: number
  /** For a game with a page and a Studio of its own: how Lens finds them, see lens/serve.ts. */ lens?: object
}
export type Walk = {
  /** Script with `globalThis.test = (n) => ...`, which prints "walk done". */ script: string
  /** Saves it begins with: a file for every name. */ saves?: Record<string, string>
  frames: number
  sizes?: string[]
  /** How the last picture looks from far away; `backlot check --keep` writes it. */ seen?: string
}
export type Project = {
  root: string
  /** Small letters and dashes: the name of files. */ short: string
  version: string
  out: string
  assets: string
  s: Settings
  /** A place in the game. */ at: (...p: string[]) => string
}
/** Looks here and in every folder above. */
export function findRoot(from = process.cwd()): string | null {
  for (let d = resolve(from); ; d = dirname(d)) {
    if (existsSync(join(d, 'backlot.json'))) return d
    if (dirname(d) === d) return null
  }
}
export function project(from?: string): Project {
  const root = findRoot(from)
  if (!root)
    throw new Error('no backlot.json here or in any folder above. `backlot new <folder>` makes a game')
  const s = JSON.parse(readFileSync(join(root, 'backlot.json'), 'utf8')) as Settings,
    at = (...p: string[]) => resolve(root, ...p)
  if (!s.name || !/^[a-z0-9][a-z0-9.-]{2,60}$/i.test(s.id ?? ''))
    throw new Error('backlot.json needs a "name", and an "id" such as org.example.mygame')
  const own = existsSync(at('package.json'))
    ? JSON.parse(readFileSync(at('package.json'), 'utf8')).version
    : ''
  return {
    ...{ root, s, at },
    version: s.version ?? own ?? '0.1.0',
    short:
      s.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'game',
    out: at(s.out ?? '.backlot'),
    assets: at(s.assets ?? 'public'),
  }
}
/** What the engine wants to know about a game, see engine/src/about.rs. */
export const aboutOf = ({ s, short, version }: Project) =>
  Object.entries({ name: s.name, id: s.id, short, version, back: s.back, mark: s.mark })
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}\n`)
    .join('')
