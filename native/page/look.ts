/** Everything about how an element looks, worked out: its letters, its place and its paint. */
import { type Areas, areas, place } from './place'
import { paint } from './paint'
import type { Words } from './cascade'
import { type Color, type Rule, color, len } from './values'

export type Flow = 'block' | 'flex' | 'grid' | 'inline' | 'inline-block' | 'none'
export type Letters = {
  size: number
  weight: number
  lean: number
  /** Height of a line. */ line: number
  space: number
  color: Color
  /** Outline: how thick, and its colour. */ stroke: number
  strokeColor: Color
  /** Digits all as wide as each other. */ even: boolean
  caps: boolean
}
export type Look = {
  words: Words
  vars: Words
  rule: Rule
  flow: Flow
  /** Stands on its own, outside the row of the others. */ out: boolean
  letters: Letters
  align: number
  wraps: boolean
  even: boolean
  dots: boolean
  order: number
  areas: Areas | null
  place: string
  paint: Float32Array
  /** It depends on the size of what is around it. */ loose: boolean
}
const BLACK: Color = [0, 0, 0, 1],
  FLOWS: Record<string, Flow> = {
    block: 'block',
    flex: 'flex',
    grid: 'grid',
    inline: 'inline',
    'inline-block': 'inline-block',
    'inline-flex': 'flex',
    'inline-grid': 'grid',
    none: 'none',
    'list-item': 'block',
  },
  SIZES: Record<string, number> = { smaller: 0.833, larger: 1.2 },
  WEIGHTS: Record<string, number> = { normal: 400, bold: 700, bolder: 700, lighter: 400 }

/** The size first: all the others can be measured with it. Handed down in points, so it is not made larger twice. */
function sized(w: Words, up: Look | null, rule: Rule) {
  const before = up?.letters.size ?? 16,
    v = w['font-size']
  if (!v || v === up?.words['font-size']) return before
  const l = SIZES[v] ? { px: before * SIZES[v], k: 0 } : len(v, { ...rule, em: before })
  return l ? l.px + l.k * before : before
}
function letters(w: Words, up: Look | null, rule: Rule): Letters {
  const { em: size } = rule,
    now = color(w.color ?? '', up?.letters.color ?? BLACK) ?? BLACK,
    line = w['line-height'],
    high =
      !line || line === 'normal'
        ? size * 1.22
        : /^[\d.]+$/.test(line)
          ? +line * size
          : (l(line)?.px ?? size) + (l(line)?.k ?? 0) * size,
    stroke = /^(\S+\(.*\)|\S+)\s+(.+)$/.exec(w['-webkit-text-stroke'] ?? '')
  function l(v: string) {
    return len(v, rule)
  }
  return {
    size,
    weight: WEIGHTS[w['font-weight']] ?? +(w['font-weight'] ?? 400),
    lean: w['font-style'] === 'italic' ? 0.2 : 0,
    line: high,
    space: l(w['letter-spacing'] ?? '0px')?.px ?? 0,
    color: now,
    stroke: stroke ? (l(stroke[1])?.px ?? 0) : 0,
    strokeColor: stroke ? (color(stroke[2], now) ?? BLACK) : BLACK,
    even: w['font-variant-numeric'] === 'tabular-nums',
    caps: w['text-transform'] === 'uppercase',
  }
}
type Around = { w: number; h: number }
export function look(q: { words: Words; vars: Words }, up: Look | null, room: Around, around: Around): Look {
  const w = q.words,
    zoom = (up?.rule.zoom ?? 1) * (+w.zoom || 1),
    rule: Rule = { em: 0, zoom, w: room.w, h: room.h }
  rule.em = sized(w, up, rule)
  const out = w.position === 'absolute' || w.position === 'fixed',
    asked = FLOWS[w.display ?? 'inline'] ?? 'block',
    // whatever stands alone, or in a row of boxes, is a box itself
    boxed = out || up?.flow === 'flex' || up?.flow === 'grid',
    flow = boxed && (asked === 'inline' || asked === 'inline-block') ? 'block' : asked,
    l = letters(w, up, rule),
    it = { words: w, rule, flow, up, around, loose: false }
  return {
    ...q,
    rule,
    flow,
    out,
    letters: l,
    align: w['text-align'] === 'center' ? 1 : w['text-align'] === 'right' ? 2 : 0,
    wraps: w['white-space'] !== 'nowrap',
    even: w['text-wrap'] === 'balance',
    dots: w['text-overflow'] === 'ellipsis',
    order: +(w.order ?? 0),
    areas: areas(w['grid-template-areas']),
    place: place(it),
    paint: paint(w, rule, l.color, out || flow !== 'inline'),
    loose: it.loose,
  }
}
