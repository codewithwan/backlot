/** Writes down for the engine how a box is laid out. The words are those of a style sheet, the numbers are final. */
import type { Words } from './cascade'
import type { Flow, Look } from './look'
import { type Rule, len, mixed } from './values'

/** Every named part of a grid as [first row, first column, last row, last column], counted by lines. */
export type Areas = Record<string, [number, number, number, number]>
const known = new Map<string, Areas>()
export function areas(v?: string): Areas | null {
  if (!v || v === 'none') return null
  let a = known.get(v)
  if (a) return a
  a = {}
  v.split('|').forEach((row, r) =>
    row
      .trim()
      .split(/\s+/)
      .forEach((name, c) => {
        const q = (a![name] ??= [r + 1, c + 1, r + 2, c + 2])
        q[2] = Math.max(q[2], r + 2)
        q[3] = Math.max(q[3], c + 2)
      }),
  )
  known.set(v, a)
  return a
}
export type Boxed = {
  words: Words
  rule: Rule
  flow: Flow
  up: Look | null
  around: { w: number; h: number }
  loose: boolean
}
const num = (n: number) => String(Math.round(n * 1000) / 1000),
  WORDS = /^(auto|none|min-content|max-content|fit-content|stretch|content|normal)$/

/** One length as the engine reads it. `down` = a share of the height. */
function size(b: Boxed, v: string | undefined, down: boolean, other = 'auto'): string {
  if (v === undefined || v === '') return other
  if (WORDS.test(v)) return v
  const whole = down ? b.around.h : b.around.w
  if (mixed(v)) b.loose = true
  const l = len(v, b.rule, whole)
  if (!l) return other
  return l.k && !l.px ? num(l.k * 100) + '%' : num(l.px + l.k * whole) + 'px'
}
const SIDES = ['top', 'right', 'bottom', 'left']
const sides = (b: Boxed, name: (s: string) => string, other: string, down = false) =>
  SIDES.map((s, i) => size(b, b.words[name(s)], down && i % 2 === 0, other)).join(' ')

/** Columns and rows: every length in them on its own. */
const tracks = (b: Boxed, v: string, down: boolean) =>
  v.replace(
    /(?<!\w)(?:min|max|clamp|calc)\((?:[^()]|\([^()]*\))*\)|(?<![\w.-])-?[\d.]+(?:px|em|cqw|cqh|ch|rem)?(?![\w.%])/g,
    (q, at: number) =>
      // the number in "repeat(3, ..." is not a length
      /repeat\($/.test(v.slice(0, at)) ? q : size(b, q, down),
  )

const PLAIN = [
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'align-items',
  'align-self',
  'align-content',
  'justify-items',
].concat(['justify-self', 'justify-content', 'aspect-ratio', 'overflow', 'grid-auto-flow'])
function grid(b: Boxed, out: string[]) {
  const w = b.words,
    area = b.up?.areas?.[w['grid-area'] ?? '']
  if (area) out.push(`grid-row:${area[0]} / ${area[2]}`, `grid-column:${area[1]} / ${area[3]}`)
  else {
    if (w['grid-row']) out.push('grid-row:' + w['grid-row'])
    if (w['grid-column']) out.push('grid-column:' + w['grid-column'])
  }
  if (b.flow !== 'grid') return
  for (const k of ['grid-template-columns', 'grid-template-rows', 'grid-auto-columns', 'grid-auto-rows'])
    if (w[k] && w[k] !== 'none') out.push(`${k}:${tracks(b, w[k], k.endsWith('rows'))}`)
}
export function place(b: Boxed): string {
  const w = b.words
  if (b.flow === 'none') return 'display:none'
  const out = [`display:${b.flow === 'inline' ? 'block' : b.flow}`]
  if (w.position) out.push('position:' + w.position)
  if (SIDES.some((s) => w[s])) out.push('inset:' + sides(b, (s) => s, 'auto', true))
  if (SIDES.some((s) => w['margin-' + s])) out.push('margin:' + sides(b, (s) => 'margin-' + s, '0px'))
  if (SIDES.some((s) => w['padding-' + s])) out.push('padding:' + sides(b, (s) => 'padding-' + s, '0px'))
  if (SIDES.some((s) => w[`border-${s}-width`]))
    out.push('border-width:' + sides(b, (s) => `border-${s}-width`, '0px'))
  for (const k of ['width', 'min-width', 'height', 'min-height'])
    if (w[k]) out.push(`${k}:${size(b, w[k], k.endsWith('height'))}`)
  for (const k of ['max-width', 'max-height'])
    if (w[k] && w[k] !== 'none') out.push(`${k}:${size(b, w[k], k.endsWith('height'))}`)
  if (w['flex-basis']) out.push('flex-basis:' + size(b, w['flex-basis'], false))
  if (w['row-gap'] || w['column-gap'])
    out.push(`gap:${size(b, w['row-gap'], true, '0px')} ${size(b, w['column-gap'], false, '0px')}`)
  for (const k of PLAIN) if (w[k]) out.push(`${k}:${w[k]}`)
  grid(b, out)
  return out.join(';')
}
