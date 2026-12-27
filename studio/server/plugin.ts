/** The Studio's side of Vite: the pages of a game that has none of its own, and one door through which the page may do what stands in deeds/.
    Only from this computer, only with the word that our own page was given, never in a build. */
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join, relative, sep } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import { type Project, project, BACKLOT } from '../../build/project'
import { deed, doIt } from '../../deeds/all'
import { own } from '../../deeds/values'

const HERE = /^(::1|127\.|::ffff:127\.)/,
  HOSTS = /^(localhost|127\.0\.0\.1|\[::1\]):\d+$/
/** The name of this computer has to stand in the question too: a page elsewhere can point a name of its own at us. */
const near = (q: IncomingMessage) =>
  HERE.test(q.socket.remoteAddress ?? '') && HOSTS.test(q.headers.host ?? '')

async function body(q: IncomingMessage) {
  let all = ''
  for await (const part of q) if ((all += part).length > 2e6) throw new Error('too long')
  return JSON.parse(all)
}
const no = (r: ServerResponse, code: number, words: string) => {
  r.statusCode = code
  r.end(words)
}
/** Every file in the folder with pictures and sounds. */
function assets(dir: string, at = dir): { path: string; bytes: number; at: number }[] {
  if (!existsSync(at)) return []
  return readdirSync(at, { withFileTypes: true })
    .filter((e) => !e.name.startsWith('.'))
    .flatMap((e) => {
      const p = join(at, e.name)
      if (e.isDirectory()) return assets(dir, p)
      const { size, mtimeMs } = statSync(p)
      return [{ path: relative(dir, p).split(sep).join('/'), bytes: size, at: mtimeMs }]
    })
}
/** One slow thing at a time: two of them would write over each other. */
let busy = ''
async function work(p: Project, q: IncomingMessage, r: ServerResponse) {
  const { name, q: words } = (await body(q)) as { name: string; q: Record<string, unknown> },
    d = deed(name)
  if (!d) return no(r, 404, `nothing here is called "${name}"`)
  if (d.slow && busy) return no(r, 409, `${busy} is still going on`)
  r.setHeader('content-type', 'application/x-ndjson')
  const say = (o: object) => void r.write(JSON.stringify(o) + '\n')
  if (d.slow) busy = name
  try {
    say({ answer: await doIt(p, name, words, (line) => say({ say: line }), 'person') })
  } catch (e) {
    say({ error: e instanceof Error ? e.message : String(e) })
  } finally {
    if (d.slow) busy = ''
  }
  r.end()
}
/** Pictures that we made ourselves, and no other file of this computer. */
function picture(p: Project, q: IncomingMessage, r: ServerResponse) {
  const file = p.at(new URL(q.url ?? '', 'http://x').searchParams.get('file') ?? ''),
    homes = [p.out, join(p.root, '.lens')].filter(existsSync).map((d) => realpathSync(d) + sep)
  if (!file.endsWith('.png') || !existsSync(file) || !homes.some((h) => realpathSync(file).startsWith(h)))
    return no(r, 404, 'no such picture')
  r.setHeader('content-type', 'image/png')
  r.setHeader('cache-control', 'no-store')
  r.end(readFileSync(file))
}
const GAME = 'virtual:backlot-game',
  SHOWN = 'virtual:backlot-studio'
const html = (title: string, script: string, back: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <link rel="icon" href="data:," />
    <title>${title.replace(/[<&]/g, '')}</title>
    <style>html, body { margin: 0; height: 100%; background: ${/^#\w+$/.test(back) ? back : '#0e1013'} }</style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="${script}"></script>
  </body>
</html>`
/** What stands behind our own names. */
function virtual(p: Project, id: string) {
  const src = (f: string) => JSON.stringify(p.at(f))
  if (id === GAME)
    return `${(p.s.styles ?? []).map((f) => `import ${src(f)}`).join('\n')}
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import App from ${src(p.s.app ?? 'src/App.tsx')}
createRoot(document.getElementById('root')).render(createElement(App))`
  const { name, short } = { name: p.s.name, short: p.short }
  return `${p.s.studio ? `import shown from ${src(p.s.studio)}` : 'const shown = { things: [] }'}
export default shown
export const game = ${JSON.stringify({ name, short, values: p.s.values ?? [] })}`
}
function doors(p: Project, server: ViteDevServer, token: string) {
  const guard =
    (f: (q: IncomingMessage, r: ServerResponse) => unknown, secret = false) =>
    async (q: IncomingMessage, r: ServerResponse) => {
      if (!near(q) || (secret && (q.method !== 'POST' || q.headers['x-backlot'] !== token)))
        return no(r, 403, 'only from this computer, and only from the Studio')
      try {
        await f(q, r)
      } catch (e) {
        no(r, 400, e instanceof Error ? e.message : String(e))
      }
    }
  server.middlewares.use(
    '/__backlot/do',
    guard((q, r) => work(p, q, r), true),
  )
  server.middlewares.use(
    '/__backlot/picture',
    guard((q, r) => picture(p, q, r)),
  )
  server.middlewares.use(
    '/__backlot/files',
    guard((_, r) => {
      r.setHeader('content-type', 'application/json')
      r.end(JSON.stringify(assets(p.assets)))
    }),
  )
}
/** `pages` = false for a game that has its own index.html: then only the door is added. */
export function backlot({ pages = true, from }: { pages?: boolean; from?: string } = {}): Plugin {
  const p = project(from),
    token = randomBytes(24).toString('hex'),
    ids = [GAME, SHOWN]
  return {
    name: 'backlot',
    apply: 'serve',
    config: () => ({
      ...(pages && { root: p.root, publicDir: p.assets, appType: 'custom' as const }),
      resolve: { dedupe: ['react', 'react-dom', 'three', '@react-three/fiber'] },
      // it is TypeScript, and read as it stands
      optimizeDeps: {
        exclude: ['backlot'],
        include: [
          'backlot > @react-three/fiber',
          'react',
          'react-dom',
          'react-dom/client',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          'three',
        ],
      },
      server: { fs: { allow: [p.root, BACKLOT] } },
    }),
    resolveId: (id) => (ids.includes(id) ? `\0${id}` : undefined),
    load: (id) => (id.startsWith('\0virtual:backlot') ? virtual(p, id.slice(1)) : undefined),
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'backlot', content: token }, injectTo: 'head' }],
    // written by the Studio a moment ago: the page has these values already and must not be loaded again
    handleHotUpdate: ({ file }) => (Date.now() - (own.get(file) ?? 0) < 3000 ? [] : undefined),
    configureServer(server) {
      doors(p, server, token)
      server.watcher.on('all', () => server.ws.send({ type: 'custom', event: 'backlot:changed' }))
      if (!pages) return
      server.middlewares.use(async (q, r, next) => {
        const path = (q.url ?? '/').split('?')[0],
          studio = /^\/studio\/?$/.test(path)
        if (path !== '/' && !studio) return next()
        const page = studio
          ? html(
              `${p.s.name} Studio`,
              `/@fs/${join(BACKLOT, 'studio/main.tsx').replace(/^\//, '')}`,
              '#0e1013',
            )
          : html(p.s.name, `/@id/${GAME}`, p.s.back ?? '#0e1013')
        r.setHeader('content-type', 'text/html')
        r.end(await server.transformIndexHtml(q.url ?? '/', page))
      })
    },
  }
}
export default backlot
