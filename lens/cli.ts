/**
 * Lens on the command line: look at anything in the project without opening a window.
 *   backlot lens list [word]                 what there is to look at
 *   backlot lens film <id> [..]              pictures in a row, with a curve of the motion and what is wrong with it
 *        --moments a,b   --angles front,side,half,back,above,below   --from 2 --secs 3 --frames 12 --cols 6
 *        --size 480x320  --zoom 0.7  --yaw 0.4 --pitch 0.2  --real (as people see it, not by itself)  --seed 3  --out file.png
 *   backlot lens judge [id or group ..]      only the verdict about the motion, for many
 *   backlot lens keep <id> / compare <id>    remember how it looks now / put then and now beside each other
 *   backlot lens sound [id ..]               length, loudness, clicks, silence of the sound files
 *   backlot lens play <file with steps>      drives the playable room, a picture after every step (steps between lines of ---)
 *   backlot lens seeds [n]                   tries so many worlds and says which share is broken
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Browser, browser, wait } from './chrome'
import type { said } from './run'
import { ROOT, serve, settings } from './serve'
import type { SoundFile, Subject } from './target'

const [what = 'help', ...rest] = process.argv.slice(2),
  flags = new Map<string, string>(),
  words: string[] = []
for (let i = 0; i < rest.length; i++) {
  if (!rest[i].startsWith('--')) words.push(rest[i])
  else if (['--real', '--touch', '--json'].includes(rest[i])) flags.set(rest[i].slice(2), '1')
  else flags.set(rest[i].slice(2), rest[++i] ?? '')
}
const num = (k: string) => (flags.has(k) ? Number(flags.get(k)) : undefined),
  list = (k: string) => flags.get(k)?.split(',').filter(Boolean),
  OUT = join(ROOT, '.lens'),
  file = (id: string, end: string) => join(OUT, `${id.replace(/[^\w-]+/g, '_')}${end}`)
type Said = ReturnType<typeof said> & { name?: string }
type Strip = { png: string; said: Said[] }
mkdirSync(join(OUT, 'keep'), { recursive: true })

function ask(id: string) {
  const [width, height] = (flags.get('size') ?? '480x320').split('x').map(Number)
  return {
    ...{ id, width, height, moments: list('moments'), angles: list('angles') },
    ...{ from: num('from'), secs: num('secs'), frames: num('frames'), cols: num('cols'), seed: num('seed') },
    look: {
      ...(num('zoom') && { zoom: num('zoom') }),
      ...(flags.has('yaw') && { yaw: num('yaw') }),
      ...(flags.has('pitch') && { pitch: num('pitch') }),
      ...(flags.has('real') && { whole: false }),
    },
  }
}
const call = <T>(b: Browser, name: string, ...args: unknown[]) =>
  b.js<T>(`__lens.${name}(${args.map((a) => JSON.stringify(a)).join(',')})`)
/** Runs with a page that has its door open, and always cleans up behind itself. */
async function withPage<T>(
  use: (b: Browser, url: string) => Promise<T>,
  page = settings().page,
  ready = 'globalThis.__lens',
) {
  const s = await serve(settings())
  try {
    const b = await browser(1280, 800)
    try {
      await b.go(s.url + page)
      if (!(await b.until(ready, 60)))
        throw new Error(`the page never got ready: ${b.errors.slice(0, 3).join('\n')}`)
      const out = await use(b, s.url)
      if (b.errors.length)
        console.log(`the page complained:\n${[...new Set(b.errors)].slice(0, 5).join('\n')}`)
      return out
    } finally {
      await b.close()
    }
  } finally {
    await s.stop()
  }
}
const faults = (s: Said) =>
  s.faults.map((f) => `${f.kind} at ${f.t} s (${f.much}) ${f.name.split('/').slice(-3).join('/')}`)
function tell(s: Said) {
  console.log(
    `${s.name ?? s.id}: motion ${s.score ?? '-'}, fills ${Math.round(s.fills.share * 100)} %${s.fills.cut ? ' and sticks out' : ''}, light ${s.tone.light}, colour ${s.tone.strong}, loud ${s.tone.loud} | ${Object.entries(
      s.most,
    )
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}`,
  )
  for (const f of faults(s)) console.log(`  ${f}`)
}
/** Those meant by the words: whole ids, groups, or how an id begins. None = all. */
const pick = <T extends { id: string; group: string }>(all: T[]) =>
  words.length
    ? all.filter((q) =>
        words.some(
          (w) => q.id === w || q.group.toLowerCase() === w.toLowerCase() || q.id.startsWith(`${w}-`),
        ),
      )
    : all

const DO: Record<string, () => Promise<void>> = {
  list: () =>
    withPage(async (b) => {
      const all = await call<Subject[]>(b, 'subjects'),
        w = (words[0] ?? '').toLowerCase()
      for (const q of all.filter((s) => `${s.id} ${s.name} ${s.group}`.toLowerCase().includes(w)))
        console.log(
          `${q.group} | ${q.id} | ${q.name}${q.moments?.length ? ` | ${q.moments.map((m) => m[0]).join(', ')}` : ''}`,
        )
    }),
  film: () =>
    withPage(async (b) => {
      if (!words.length) throw new Error('which one? backlot lens list')
      for (const id of words) {
        const r = await call<Strip>(b, 'strip', ask(id)),
          to = words.length === 1 && flags.has('out') ? flags.get('out')! : file(id, '.png')
        writeFileSync(to, Buffer.from(r.png, 'base64'))
        writeFileSync(file(id, '.json'), JSON.stringify(r.said, null, 1))
        r.said.forEach(tell)
        console.log(to)
      }
    }),
  judge: async () => {
    const all = await withPage(async (b, url) => {
      const l = pick(await call<Subject[]>(b, 'subjects')),
        jobs = l.flatMap((q) =>
          (list('moments') ?? (q.moments?.length ? q.moments.map((m) => m[0]) : [''])).map((moment) => ({
            q,
            moment,
          })),
        ),
        out: Said[] = [],
        // a few pages side by side: more would only wait for the same graphics card
        others = await Promise.all(
          Array.from({ length: Math.min(3, Math.ceil(jobs.length / 12)) }, () => browser(400, 300)),
        )
      try {
        await Promise.all(
          others.map(
            async (o) => (await o.go(url + settings().page), await o.until('globalThis.__lens', 60)),
          ),
        )
        await Promise.all(
          [b, ...others].map(async (o) => {
            for (let j = jobs.shift(); j; j = jobs.shift())
              out.push({
                ...(await call<Said>(o, 'judge', {
                  ...ask(j.q.id),
                  moment: j.moment,
                  secs: num('secs') ?? j.q.secs ?? 6,
                })),
                name: `${j.q.id}${j.moment ? ` ${j.moment}` : ''}`,
              })
          }),
        )
      } finally {
        await Promise.all(others.map((o) => o.close()))
      }
      return out
    })
    all.sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
    writeFileSync(join(OUT, 'judge.json'), JSON.stringify(all, null, 1))
    for (const s of all.filter((q) => (q.score ?? 100) < 100))
      console.log(`${s.score} ${s.name}: ${faults(s).join('; ')}`)
    console.log(`${all.length} looked at, ${all.filter((q) => (q.score ?? 100) >= 90).length} move well`)
  },
  keep: () =>
    withPage(async (b) => {
      for (const id of words) {
        const r = await call<Strip>(b, 'strip', ask(id))
        writeFileSync(
          join(OUT, 'keep', `${id.replace(/[^\w-]+/g, '_')}.json`),
          JSON.stringify({ ask: ask(id), ...r }),
        )
        console.log(`${id}: kept`)
      }
    }),
  compare: () =>
    withPage(async (b) => {
      for (const id of words) {
        const was = JSON.parse(
            readFileSync(join(OUT, 'keep', `${id.replace(/[^\w-]+/g, '_')}.json`), 'utf8'),
          ) as Strip & { ask: object },
          now = await call<Strip>(b, 'strip', was.ask),
          r = await call<{ png: string; changed: number }>(b, 'beside', was.png, now.png)
        writeFileSync(file(id, '-compare.png'), Buffer.from(r.png, 'base64'))
        console.log(
          `${id}: ${(r.changed * 100).toFixed(1)} % of the picture is different. Then above, now below: ${file(id, '-compare.png')}`,
        )
        now.said.forEach((s, i) =>
          console.log(`  ${s.name}: motion ${was.said[i]?.score ?? '-'} then, ${s.score ?? '-'} now`),
        )
      }
    }),
  sound: () =>
    withPage(async (b) => {
      let bad = 0
      for (const q of pick(await call<SoundFile[]>(b, 'sounds'))) {
        const h = await call<{ secs: number; peak: number; loud: number; bright: number; faults: string[] }>(
          b,
          'hear',
          q.id,
        )
        if (h.faults.length) bad++
        console.log(
          `${q.id.padEnd(22)} ${h.secs.toFixed(2).padStart(7)} s  peak ${h.peak.toFixed(1).padStart(6)} dB  loud ${h.loud.toFixed(1).padStart(6)} dB  ${String(h.bright).padStart(5)} Hz  ${h.faults.join(', ')}`,
        )
      }
      console.log(`${bad} with something to look at`)
    }),
  play: async () => {
    const q = settings(),
      steps = (words[0] ? readFileSync(words[0], 'utf8') : await Bun.stdin.text()).split(/\n---\n/)
    await withPage(
      async (b) => {
        if (flags.has('touch')) await b.size(844, 390, true)
        await wait(2000)
        for (const [i, s] of steps.entries()) {
          const got = await b.js(`(async()=>{${s}\n})()`).catch((e: Error) => `wrong: ${e.message}`)
          await wait(num('wait') ?? 900)
          const to = file(flags.get('name') ?? 'play', `-${i}.png`)
          writeFileSync(to, await b.shot())
          console.log(`${to}${got === undefined || got === null ? '' : `  ${JSON.stringify(got)}`}`)
        }
      },
      q.room ?? q.page,
      q.ready,
    )
  },
  seeds: async () => {
    const { seeds } = settings()
    if (!seeds) throw new Error('lens.json does not say what tries the seeds')
    const p = Bun.spawn([...seeds.split(' '), ...rest], { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' })
    process.exit(await p.exited)
  },
  help: async () =>
    console.log(
      readFileSync(import.meta.path, 'utf8')
        .split('*/')[0]
        .replace(/^\/\*\*|^ \* ?/gm, ''),
    ),
}
await (DO[what] ?? DO.help)()
process.exit(0)
