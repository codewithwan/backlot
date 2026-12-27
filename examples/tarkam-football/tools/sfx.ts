/** The sounds of the game, made with ElevenLabs. What each one should sound like stands in sfx.json.
      bun tools/sfx.ts                  what there is, what the missing ones cost, and what is left; spends nothing
      bun tools/sfx.ts make             makes the missing ones, the first in the list first, and stops before the credits run out
      bun tools/sfx.ts make cheer groan   makes these again
    Signing in: `elevenlabs auth login`, their own tool keeps the key. Needs `elevenlabs` and `ffmpeg`. */
import { existsSync, mkdirSync } from 'node:fs'
import wishes from './sfx.json'

type Wish = { text: string; secs: number; loop?: boolean }
const all = wishes as Record<string, Wish>,
  HOME = `${import.meta.dir}/..`,
  OUT = `${HOME}/public/assets/sounds`,
  RAW = `${HOME}/.sfx`,
  /** Credits for a second, as counted. */ PRICE = 10,
  [what = 'list', ...ask] = process.argv.slice(2),
  has = (id: string) => existsSync(`${OUT}/${id}.mp3`),
  cost = (l: string[]) => l.reduce((n, id) => n + Math.ceil(all[id].secs * PRICE), 0)
async function run(...words: string[]) {
  const p = Bun.spawn(words, { stdout: 'pipe', stderr: 'pipe' }),
    [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()])
  if (await p.exited) throw new Error(`${words.slice(0, 3).join(' ')}: ${(err || out).slice(-400)}`)
  return out + err
}
async function purse() {
  const s = JSON.parse(await run('elevenlabs', 'user', 'subscription', 'get', '--format', 'json'))
  return s.character_limit - s.character_count
}
/** Silence at both ends goes, and all of them are equally loud: how loud each is in the game stands in src/values.json. The end may be much softer than the start: a sound dies away. */
async function even(id: string) {
  const from = `${RAW}/${id}.mp3`,
    top = Number(/max_volume: (-?[\d.]+)/.exec(await run('ffmpeg', '-i', from, '-af', 'volumedetect', '-f', 'null', '-'))?.[1] ?? 0),
    quiet = (from: number) => `silenceremove=start_periods=1:start_threshold=${from}dB`,
    how = all[id].loop ? 'loudnorm=I=-28:TP=-6' : `aformat=channel_layouts=mono,volume=${-1 - top}dB,${quiet(-42)},areverse,${quiet(-58)},afade=d=0.03,areverse,loudnorm=I=-18:TP=-2,alimiter=limit=0.8:level=0`
  await run('ffmpeg', '-v', 'error', '-y', '-i', from, '-af', how, '-ar', '44100', '-ac', all[id].loop ? '2' : '1', '-b:a', '96k', `${OUT}/${id}.mp3`)
}
async function make(id: string) {
  const q = all[id]
  await run(
    ...['elevenlabs', 'text-to-sound-effects', 'convert', '--text', q.text, '--output', `${RAW}/${id}.mp3`, '--quiet'],
    ...['--duration-seconds', `${q.secs}`, '--loop', `${!!q.loop}`, '--prompt-influence', '0.5'],
    // only the older one can make a sound that repeats
    ...['--model-id', q.loop ? 'eleven_text_to_sound_v2' : 'eleven_text_to_sound_v3'],
  )
  await even(id)
  console.log(`${id}: made`)
}
const wrong = ask.filter((id) => !all[id])
if (wrong.length) throw new Error(`not in sfx.json: ${wrong.join(', ')}`)
const missing = ask.length ? ask : Object.keys(all).filter((id) => !has(id))
if (what === 'list') {
  for (const [id, q] of Object.entries(all)) console.log(`${has(id) ? '  ' : '- '}${id.padEnd(15)}${`${q.secs} s`.padEnd(8)}${q.text}`)
  console.log(`\nmissing: ${missing.length}, about ${cost(missing)} credits; left: ${await purse()}`)
} else if (what === 'even') await Promise.all(missing.map(even))
else {
  mkdirSync(OUT, { recursive: true })
  mkdirSync(RAW, { recursive: true })
  let left = (await purse()) - 100
  const list = missing.filter((id) => (left -= cost([id])) > 0),
    worker = async () => {
      for (let id = list.shift(); id; id = list.shift()) await make(id)
    }
  // three at a time, as many as their smallest plan allows
  await Promise.all([worker(), worker(), worker()])
  console.log(`left: ${await purse()} credits`)
}
