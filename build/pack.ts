/** Packs a game for the engine: one script with every style sheet already read, and beside it who the game is and whatever it made ahead. */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { BunPlugin } from 'bun'
import { type Sheet, read } from '../native/page/sheet'
import { aboutOf, type Project, BACKLOT } from './project'

const native = (p: string) => join(BACKLOT, 'native', p)
/** A style sheet with everything it asks for in its place. */
function whole(path: string): string {
  return readFileSync(path, 'utf8').replace(/@import ['"](\..+?)['"];/g, (_, p: string) =>
    whole(join(dirname(path), p)),
  )
}
export const looks = (p: Project) =>
  [native('page/base.css'), ...(p.s.styles ?? []).map((f) => p.at(f))].reduce<Sheet>(
    (s, f) => read(whole(f), s),
    { rules: [], frames: {} },
  )

/** For a game that only says what it shows. */
const start = (p: Project) => `import ${JSON.stringify(native('web.ts'))}
import { play } from ${JSON.stringify(native('play.tsx'))}
import { jsx } from 'react/jsx-runtime'
import App from ${JSON.stringify(p.at(p.s.app ?? 'src/App.tsx'))}
play({ app: jsx(App, {}) })
`
const plugin = (p: Project): BunPlugin => ({
  name: 'backlot',
  setup(b) {
    b.onResolve({ filter: /^backlot:start$/ }, () => ({ path: 'start', namespace: 'backlot' }))
    b.onLoad({ filter: /^start$/, namespace: 'backlot' }, () => ({ contents: start(p), loader: 'tsx' }))
    b.onResolve({ filter: /^looks$/ }, () => ({ path: 'looks', namespace: 'backlot' }))
    b.onLoad({ filter: /^looks$/, namespace: 'backlot' }, () => ({
      contents: JSON.stringify(looks(p)),
      loader: 'json',
    }))
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }))
    // our own windows into a world, and React's elements with one more kind
    b.onResolve({ filter: /^@react-three\/fiber$/ }, () => ({ path: native('page/fiber.tsx') }))
    b.onResolve({ filter: /^react\/jsx-(dev-)?runtime$/ }, (q) =>
      /page[\\/]jsx\.ts$/.test(q.importer) ? undefined : { path: native('page/jsx.ts') },
    )
    // one React and one three.js, those of the game, also while Backlot lies somewhere else
    b.onResolve({ filter: /^(react|react-dom|three)(\/.*)?$/ }, (q) =>
      q.importer.startsWith(p.root) && !q.importer.includes('node_modules')
        ? undefined
        : { path: Bun.resolveSync(q.path, p.root) },
    )
  },
})
/** `players` = as short as it gets, with a map of our own to read a crash report with. */
export async function pack(p: Project, to: string, players = false) {
  mkdirSync(dirname(to), { recursive: true })
  const { entry } = p.s,
    // Bun wants a file to begin with
    done = await Bun.build({
      entrypoints: [entry ? p.at(entry) : join(BACKLOT, 'build/start.ts')],
      root: p.root,
      target: 'browser',
      format: 'iife',
      minify: { whitespace: true, syntax: true, identifiers: players },
      sourcemap: players ? 'external' : 'none',
      define: {
        'import.meta.env': '{"DEV":false,"BASE_URL":"/"}',
        'import.meta': '{}',
        'process.env.NODE_ENV': '"production"',
      },
      plugins: [plugin(p)],
      throw: false,
    })
  if (!done.success) throw new Error(`the game could not be packed\n${done.logs.join('\n')}`)
  const text = await done.outputs[0].text(),
    map = done.outputs.find((o) => o.kind === 'sourcemap')
  if (map) await Bun.write(join(dirname(to), '../maps/game.js.map'), map)
  await Bun.write(join(dirname(to), 'about.txt'), aboutOf(p))
  if (p.s.ahead) {
    const f = p.at(p.s.ahead)
    if (!existsSync(f)) throw new Error(`${p.s.ahead} is not there: see "ahead" in backlot.json`)
    // a program of its own: what it reads of the game is read anew every time
    const run = Bun.spawn([process.execPath, join(BACKLOT, 'build/ahead.ts'), f, p.root, dirname(to)], {
      ...{ cwd: p.root, stdout: 'inherit', stderr: 'pipe' },
    })
    if (await run.exited) throw new Error(`${p.s.ahead}:\n${await new Response(run.stderr).text()}`)
  }
  // last, because whoever watches this file starts to play it at once
  await Bun.write(to, text)
  return text.length
}
