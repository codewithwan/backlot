/** The rules of docs/INSIDE.md, checked: format, length, who may use whom, circles, types. Run: bun run check */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..'),
  MOST = 300,
  LONG = { function: 60, component: 130 }
/** What each folder may use, besides itself. */
const MAY: Record<string, string[]> = {
  kit: [],
  native: ['kit'],
  // made for any project, so it knows none of the others
  lens: [],
  studio: ['kit', 'lens', 'build', 'deeds'],
  build: ['native', 'studio', 'deeds'],
  deeds: ['build', 'studio'],
  tools: ['build', 'deeds', 'lens', 'studio'],
}
/** The page of the Studio may know what the server's side is made of, but never load it: only types. */
const PAGE = /^studio\/(?!server\/)/
const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : []
    }),
  name = (p: string) => relative(ROOT, p).replaceAll('\\', '/'),
  files = [...Object.keys(MAY), 'test'].flatMap((d) => walk(join(ROOT, d))),
  wrong: string[] = []

/** Formatted code closes a function on the indent it started on, so no parser is needed. */
function longest(text: string) {
  const open: { indent: number; at: number }[] = []
  let most = 0
  text.split('\n').forEach((l, i) => {
    const indent = l.length - l.trimStart().length,
      last = open.at(-1)
    if (last && indent === last.indent && /^\s*\}/.test(l)) {
      most = Math.max(most, i - last.at + 1)
      open.pop()
    }
    if (
      /(\bfunction\b.*|=> |\)(: [^=]+)? )\{$/.test(l) &&
      !/^\s*(\} else |if|for|while|switch|return \{)/.test(l)
    )
      open.push({ indent, at: i })
  })
  return most
}
/** Everything a file loads from beside it. */
function uses(p: string, text: string) {
  const all: { to: string; types: boolean }[] = []
  for (const m of text.matchAll(
    /(?:^|\n)(?:import|export)\s+(type\s+)?([^'"`;]*?from\s*)?['"](\.[^'"]+)['"]|import\(['"](\.[^'"]+)['"]\)/g,
  )) {
    const base = normalize(join(dirname(p), m[3] ?? m[4])),
      to = ['', '.ts', '.tsx', '/index.ts'].map((e) => base + e).find((q) => files.includes(q)),
      names = (m[2] ?? '').replace(/[{}]|from/g, '').split(','),
      types =
        !!m[1] || (/^\s*\{/.test(m[2] ?? '') && names.every((x) => !x.trim() || x.trim().startsWith('type ')))
    if (to) all.push({ to, types })
  }
  return all
}
const graph = new Map<string, string[]>()
for (const p of files) {
  const text = readFileSync(p, 'utf8'),
    n = name(p),
    from = n.split('/')[0],
    lines = text.trimEnd().split('\n').length,
    limit = p.endsWith('x') ? LONG.component : LONG.function
  if (lines > MOST) wrong.push(`${n}: ${lines} lines, over ${MOST}`)
  if (from !== 'test' && /tsx?$/.test(p) && longest(text) > limit)
    wrong.push(`${n}: a function of ${longest(text)} lines, over ${limit}`)
  const l = uses(p, text)
  for (const { to, types } of l) {
    const other = name(to).split('/')[0]
    if (MAY[from] && other !== from && !MAY[from].includes(other))
      wrong.push(`${n}: ${from} may not use ${other}`)
    if (PAGE.test(n) && !types && ['build', 'deeds'].includes(other))
      wrong.push(`${n}: a page cannot load ${name(to)}, only its types`)
  }
  graph.set(
    p,
    l.filter((q) => !q.types).map((q) => q.to),
  )
}
/** Files that need each other in a circle. */
const done = new Set<string>()
function visit(p: string, way: string[]) {
  if (way.includes(p))
    return void wrong.push(`circle: ${[...way.slice(way.indexOf(p)), p].map(name).join(' > ')}`)
  if (done.has(p)) return
  for (const q of graph.get(p) ?? []) visit(q, [...way, p])
  done.add(p)
}
for (const p of files) visit(p, [])

const bin = (n: string) => join(ROOT, 'node_modules/.bin', n)
async function run(label: string, ...cmd: string[]) {
  const p = Bun.spawn(cmd, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' }),
    [a, b] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()])
  if (await p.exited) wrong.push(`${label}:\n${(a + b).trim()}`)
}
const dirs = `{${[...Object.keys(MAY), 'test', 'template'].join(',')}}`
await Promise.all([
  run('format', bin('prettier'), '--log-level', 'warn', '--check', `${dirs}/**/*.{ts,tsx,css}`, '*.ts'),
  run('types', bin('tsc'), '--noEmit'),
])
// the versions are written in three places
const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version,
  has = (f: string, words: string) =>
    (existsSync(join(ROOT, f)) && readFileSync(join(ROOT, f), 'utf8').includes(words)) ||
    void wrong.push(`${f}: does not say ${words}`)
has('engine/Cargo.toml', `version = "${version}"`)
has('CHANGELOG.md', `## ${version}`)
has('template/package.json', `backlot.git#v${version}`)

console.log(wrong.length ? wrong.join('\n') : `all right: ${files.length} files`)
process.exit(wrong.length ? 1 : 0)
