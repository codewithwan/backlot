/** What happens inside the page: a subject is played in exact steps and everything about it is written down. The panel and the command line
    both ask here, so a person and an agent always see the same. */
import { loadDice, roll } from './dice'
import { type Motion, motion } from './measure/motion'
import { apart, filled, type Tone, tone } from './measure/picture'
import { FRONT, type Look, type Point, type Target } from './target'

/** One step of the clock. Every film is taken at this pace, whatever the computer can do. */
export const STEP = 1 / 60
export type Ask = {
  id: string
  moment?: string
  /** What to look at: from `from` on, for `secs` seconds, in so many pictures. */
  from?: number
  secs?: number
  frames?: number
  look?: Partial<Look>
  width?: number
  height?: number
  /** Other dice, for what goes differently every time. */
  seed?: number
}
export type Frame = { t: number; picture: HTMLCanvasElement }
export type Film = {
  id: string
  moment: string
  secs: number
  frames: Frame[]
  motion: Motion | null
  /** One curve per name: a number for every step. */
  signals: Record<string, number[]>
  counts: Record<string, number[]>
  tone: Tone
  /** Share of the picture that changes from each frame to the next. */
  change: number[]
  /** Does it stick out of the picture, and how much of it does it fill? */
  fills: { share: number; cut: boolean }
}
const bytes = (c: HTMLCanvasElement) =>
  c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data
function copy(from: HTMLCanvasElement, width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  c.getContext('2d', { willReadFrequently: true })!.drawImage(from, 0, 0, width, height)
  return c
}
const add = (to: Record<string, number[]>, now: Record<string, number> | undefined, i: number) => {
  for (const [k, v] of Object.entries(now ?? {})) (to[k] ??= Array(i).fill(0)).push(v)
}
/** How large the thing is, from where its parts have been. */
export function spread(steps: Point[][]) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9]
  for (const l of steps)
    for (const p of l)
      if (p.seen)
        for (const k of [0, 1, 2]) {
          lo[k] = Math.min(lo[k], p.at[k])
          hi[k] = Math.max(hi[k], p.at[k])
        }
  return hi[0] < lo[0] ? 1 : Math.max(0.01, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]))
}
let ready = false
export async function film(target: Target, ask: Ask): Promise<Film> {
  if (!ready) loadDice()
  ready = true
  const { id, moment = '', from = 0, secs = 3, frames = 12, width = 480, height = 320, seed = 1 } = ask,
    look = { ...FRONT, ...ask.look }
  roll(seed)
  target.resize(width, height)
  if (!target.subjects().some((q) => q.id === id)) throw new Error(`there is no "${id}": see lens list`)
  await target.open(id, moment)
  for (let t = 0; t < from; t += STEP) target.step(STEP, look)
  const n = Math.max(1, Math.round(secs / STEP)),
    steps: Point[][] = [],
    signals: Film['signals'] = {},
    counts: Film['counts'] = {},
    out: Frame[] = []
  for (let i = 0; i <= n; i++) {
    target.step(i ? STEP : 0, look)
    if (target.points) steps.push(target.points())
    add(signals, target.signals?.(), i)
    add(counts, target.count?.(), i)
    if (out.length < frames && i >= Math.round((out.length / Math.max(1, frames - 1)) * n))
      out.push({ t: from + i * STEP, picture: copy(target.canvas, width, height) })
  }
  const px = out.map((f) => bytes(f.picture)),
    change = px.slice(1).map((p, i) => apart(px[i], p)),
    // what bends inside a shader has no places to follow, but the picture gives it away
    moves = change.some((v) => v > 0.0004)
  return {
    id,
    moment,
    secs,
    frames: out,
    motion: steps.length ? motion(steps, target.size?.() ?? spread(steps), STEP, moves) : null,
    signals,
    counts,
    tone: tone(px[0]),
    change,
    fills: filled(px[0], width),
  }
}
const label = (g: CanvasRenderingContext2D, text: string, x: number, y: number) => {
  g.font = '600 12px ui-monospace, Menlo, monospace'
  const w = g.measureText(text).width
  g.fillStyle = 'rgba(12, 14, 18, 0.78)'
  g.fillRect(x, y, w + 10, 18)
  g.fillStyle = '#f2f4f8'
  g.fillText(text, x + 5, y + 13)
}
/** A curve under the strip: how fast it moves, with a mark where something is wrong. */
function curve(g: CanvasRenderingContext2D, m: Motion, secs: number, y: number, w: number, h: number) {
  const top = Math.max(0.5, ...m.speed),
    x = (t: number) => (t / Math.max(0.01, secs)) * w
  g.fillStyle = '#14171d'
  g.fillRect(0, y, w, h)
  g.strokeStyle = '#7fb8ff'
  g.lineWidth = 1.5
  g.beginPath()
  m.speed.forEach((v, i) => g.lineTo(x(i * STEP), y + h - 4 - (v / top) * (h - 24)))
  g.stroke()
  g.fillStyle = '#ff6b5e'
  for (const f of m.faults) {
    g.fillRect(x(f.t) - 1, y, 2, h)
    g.font = '600 11px ui-monospace, Menlo, monospace'
    g.fillText(f.kind, Math.min(w - 60, x(f.t) + 4), y + h - 6)
  }
  label(g, `speed, most ${top.toFixed(1)} sizes a second`, 6, y + 4)
}
/** Several films on one sheet, one row of pictures per film, each with its time, and the curve of its motion below. */
export function sheet(films: { name: string; film: Film }[], cols = 6): HTMLCanvasElement {
  const one = films[0].film.frames[0].picture,
    H = 74,
    rows = films.map((q) => Math.ceil(q.film.frames.length / cols)),
    c = document.createElement('canvas'),
    g = c.getContext('2d')!
  c.width = one.width * Math.min(cols, Math.max(...films.map((q) => q.film.frames.length)))
  c.height = films.reduce(
    (n, q, i) => n + rows[i] * one.height + (q.film.motion && q.film.frames.length > 1 ? H : 0),
    0,
  )
  g.fillStyle = '#0e1014'
  g.fillRect(0, 0, c.width, c.height)
  let y = 0
  films.forEach(({ name, film: f }, k) => {
    f.frames.forEach((q, i) => {
      const x = (i % cols) * one.width,
        at = y + Math.floor(i / cols) * one.height
      g.drawImage(q.picture, x, at)
      label(g, i ? `${q.t.toFixed(2)} s` : `${name}  ${q.t.toFixed(2)} s`, x + 6, at + 6)
    })
    y += rows[k] * one.height
    if (f.motion && f.frames.length > 1) {
      curve(g, f.motion, f.secs, y, c.width, H)
      y += H
    }
  })
  return c
}
const round = (l: number[]) => l.map((v) => Math.round(v * 1000) / 1000)
/** Everything but the pictures, small enough to read. */
export function said(f: Film) {
  const most = Object.fromEntries(Object.entries(f.counts).map(([k, l]) => [k, Math.max(...l)]))
  return {
    id: f.id,
    moment: f.moment,
    secs: f.secs,
    score: f.motion?.score ?? null,
    faults:
      f.motion?.faults.map((q) => ({
        ...q,
        t: Math.round(q.t * 100) / 100,
        much: Math.round(q.much * 1000) / 1000,
      })) ?? [],
    alive: f.motion && Math.round(f.motion.alive * 100) / 100,
    most,
    tone: Object.fromEntries(Object.entries(f.tone).map(([k, v]) => [k, Math.round(v * 100) / 100])),
    change: round(f.change),
    fills: { share: Math.round(f.fills.share * 100) / 100, cut: f.fills.cut },
    signals: Object.fromEntries(
      Object.entries(f.signals).map(([k, l]) => [k, round(l.filter((_, i) => i % 6 === 0))]),
    ),
  }
}
