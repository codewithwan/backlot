/** Everyday work with a game: what it is, how it looks, whether it is right, and the finished app. */
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { bundle, sizeOf } from '../build/bundle'
import { logOf } from '../build/dev'
import { engine } from '../build/engine'
import { look } from '../build/look'
import { pack } from '../build/pack'
import { type Project, VERSION } from '../build/project'
import { pictures, tell, walk } from '../build/walk'
import { type Answer, type Deed, sh } from './deed'

const FINISHED = /\.(dmg|exe|zip|deb|tar\.gz)$/
export function built(p: Project) {
  return !existsSync(p.out)
    ? []
    : readdirSync(p.out)
        .filter((n) => FINISHED.test(n))
        .map((name) => {
          const { size, mtimeMs } = statSync(join(p.out, name))
          return { name, mb: size / 1e6, at: mtimeMs }
        })
        .sort((a, b) => b.at - a.at)
}
const info: Deed = {
  name: 'info',
  about: 'What this game is: its name, versions, sizes, and what was built last. Good to begin with.',
  ...{ asks: {}, does: 'reads' },
  run(p) {
    const apps = built(p),
      data = {
        ...{ name: p.s.name, id: p.s.id, version: p.version, about: p.s.about ?? '', root: p.root },
        ...{ backlot: VERSION, values: p.s.values ?? [], studio: p.s.studio ?? null, apps },
        pictures: pictures(p),
        assets: existsSync(p.assets) ? sizeOf(p.assets) / 1e6 : 0,
      }
    return {
      text: [
        `${data.name} ${data.version}, made with Backlot ${VERSION}, in ${p.root}`,
        data.about,
        `pictures and sounds: ${data.assets.toFixed(1)} MB`,
        ...apps.map((a) => `built: ${a.name}, ${a.mb.toFixed(1)} MB`),
      ]
        .filter(Boolean)
        .join('\n'),
      data,
    }
  },
}
const picture: Deed = {
  name: 'look',
  about:
    'A picture of the running game from the real engine, without a window. With `script` it is played first: `globalThis.test = (n) => { if (n === 10) press("Play"); if (n === 60) key("KeyW", true) }`, where n counts pictures, 60 a second.',
  asks: {
    size: {
      kind: 'string',
      about: 'Of the window, such as 1280x800 (that is what it is without this) or 844x390 for a phone.',
    },
    frames: { kind: 'number', about: 'The picture after so many is kept, 90 without it.' },
    script: {
      kind: 'string',
      about: 'JavaScript that plays, see above, or a file of the game with it, such as test/play.js.',
    },
  },
  ...{ does: 'reads', slow: true },
  async run(p, q) {
    const file = /^[\w./-]+\.js$/.test(`${q.script}`) ? p.at(`${q.script}`) : '',
      script = file ? readFileSync(file, 'utf8') : (q.script as string | undefined),
      r = await look(p, { ...q, script })
    return { text: `${r.file}\n${r.says}`, picture: r.file, bad: !!r.wrong }
  },
}
const run = async (
  p: Project,
  name: string,
  /** A folder may have a space in its name: then it has to be a list. */ cmd: string | string[],
  say: (l: string) => void,
): Promise<string | null> => {
  const r = await sh(typeof cmd === 'string' ? cmd.split(' ') : cmd, p.root, say)
  return r.code ? `${name}:\n${(r.out + r.err).trim().slice(-4000)}` : null
}
const local = (p: Project, name: string) => {
  const own = p.at('node_modules/.bin', name)
  return existsSync(own) ? own : null
}
const check: Deed = {
  name: 'check',
  about:
    'Is the game right? Types, the checks of the game itself, and a walk through it in the real engine at four window sizes, without a window.',
  asks: {
    keep: {
      kind: 'boolean',
      about: 'The last pictures of the walk are right: compare with these from now on.',
    },
    window: { kind: 'boolean', about: 'Walk in a real window, with sound.' },
  },
  ...{ does: 'reads', slow: true },
  async run(p, { keep, window }, say) {
    const wrong: string[] = [],
      tsc = existsSync(p.at('tsconfig.json')) ? local(p, 'tsc') : null
    say('types and checks')
    const all = await Promise.all([
      tsc && run(p, 'types', [tsc, '--noEmit'], () => {}),
      p.s.check && run(p, 'check', p.s.check, say),
    ])
    wrong.push(...all.filter((w): w is string => !!w))
    say('a walk through the game')
    const game = join(p.out, 'game/game.js')
    let walked = ''
    try {
      await pack(p, game)
      const l = await walk(p, game, { keep: !!keep, window: !!window })
      walked = tell(l)
      if (l.some((w) => w.wrong.length)) wrong.push('the walk')
    } catch (e) {
      wrong.push(e instanceof Error ? e.message : String(e))
    }
    return {
      text: [...wrong.filter((w) => w !== 'the walk'), walked, wrong.length ? 'not right yet' : 'all right']
        .filter(Boolean)
        .join('\n'),
      bad: wrong.length > 0,
    }
  },
}
const test: Deed = {
  name: 'test',
  about: 'Runs the tests of the game.',
  asks: { word: { kind: 'string', about: 'Only tests with this in their name.' } },
  ...{ does: 'reads', slow: true },
  async run(p, { word }, say) {
    const cmd = p.s.test?.split(' ') ?? [process.execPath, 'test'],
      r = await sh([...cmd, ...(word ? ['-t', word as string] : [])], p.root, say)
    return { text: (r.out + r.err).trim().slice(-6000), bad: r.code !== 0 }
  },
}
/** The game as players get it: sealed, so no text lies in the folder. */
async function sealed(p: Project) {
  const dir = join(p.out, 'game'),
    [game, bin] = ['game.js', 'game.bin'].map((n) => join(dir, n))
  await pack(p, game, true)
  const r = await sh([await engine(), '--seal', game, '--to', `${bin}.new`], p.root)
  if (r.code) throw new Error(`the game could not be sealed: ${r.err}`)
  renameSync(`${bin}.new`, bin)
  rmSync(game)
  return { dir, bin }
}
const build: Deed = {
  name: 'build',
  about:
    'Makes the finished app for this kind of computer: .dmg on a Mac, an installer and .zip on Windows, .deb and .tar.gz on Linux. Walks through it first.',
  ...{ asks: {}, does: 'writes', slow: true },
  async run(p, _, say): Promise<Answer> {
    const { dir, bin } = await sealed(p)
    say('a walk through the packed game')
    const l = await walk(p, bin)
    if (l.some((w) => w.wrong.length))
      return { text: `not built, the walk went wrong\n${tell(l)}`, bad: true }
    say('putting the app together')
    const made = await bundle(p, dir)
    return { text: made.map((m) => `${m.file}: ${m.mb.toFixed(1)} MB`).join('\n'), data: made }
  },
}
const log: Deed = {
  name: 'log',
  about: 'What the window of `backlot dev` said last: mistakes stand here.',
  asks: { many: { kind: 'number', about: 'Lines, 60 without it.' } },
  does: 'reads',
  run(p, { many = 60 }) {
    const f = logOf(p)
    return {
      text: existsSync(f)
        ? readFileSync(f, 'utf8')
            .trim()
            .split('\n')
            .slice(-(many as number))
            .join('\n') || 'nothing yet'
        : 'backlot dev has not run yet',
    }
  },
}
export const WORK = [info, picture, check, test, build, log]
