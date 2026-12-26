/** What a box is painted with, as the numbers the engine reads. The other side is `Paint` in engine/src/ui/mod.rs. */
import type { Words } from './cascade'
import { split } from './sheet'
import { type Color, type Len, type Rule, color, len } from './values'

/** Where each group of four numbers starts. */
export const AT = {
  fill: 0,
  fill2: 4,
  blend: 8,
  edge: 12,
  edges: 16,
  round: 20,
  shadow: 24,
  shadowAt: 28,
  inner: 32,
  innerAt: 36,
  matrix: 40,
  shift: 44,
  pivot: 48,
  state: 52,
  cut: 56,
  arc: 60,
  line: 64,
  lineAt: 68,
} as const
export const NUMBERS = 72
const SIDES = ['top', 'right', 'bottom', 'left'],
  CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'],
  CLEAR: Color = [0, 0, 0, 0],
  ZERO: Len = { px: 0, k: 0 }
/** The calls in "translate(1px, 2px) rotate(3deg)", each with what is in its brackets. */
export const calls = (v: string): [string, string[]][] =>
  split(v, ' ').flatMap((q): [string, string[]][] => {
    const m = /^([\w-]+)\((.*)\)$/s.exec(q)
    return m ? [[m[1], split(m[2], ',')]] : []
  })
export const angle = (v: string) =>
  parseFloat(v) * (v.endsWith('turn') ? 360 : v.endsWith('rad') ? 180 / Math.PI : 1)

/** [a, b, c, d, x, y, x as a share of its width, y as a share of its height] */
export function turned(v: string | undefined, r: Rule): number[] {
  const m = [1, 0, 0, 1, 0, 0, 0, 0]
  if (!v || v === 'none') return m
  const times = (a: number, b: number, c: number, d: number) => {
      const [p, q, s, t] = m
      m[0] = p * a + s * b
      m[1] = q * a + t * b
      m[2] = p * c + s * d
      m[3] = q * c + t * d
    },
    move = (x: Len, y: Len) => {
      m[4] += m[0] * x.px + m[2] * y.px
      m[5] += m[1] * x.px + m[3] * y.px
      m[6] += m[0] * x.k
      m[7] += m[3] * y.k
    },
    l = (q?: string) => (q ? (len(q, r) ?? ZERO) : ZERO)
  for (const [f, a] of calls(v)) {
    const t = (angle(a[0]) * Math.PI) / 180
    if (f === 'translate') move(l(a[0]), l(a[1]))
    else if (f === 'translateX') move(l(a[0]), ZERO)
    else if (f === 'translateY') move(ZERO, l(a[0]))
    else if (f === 'scale') times(+a[0], 0, 0, +(a[1] ?? a[0]))
    else if (f === 'scaleX') times(+a[0], 0, 0, 1)
    else if (f === 'scaleY') times(1, 0, 0, +a[0])
    else if (f === 'rotate') times(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t))
    else if (f === 'skewX') times(1, 0, Math.tan(t), 1)
  }
  return m
}
type Stop = { c: Color; from: number; to: number }
/** Colours with the places where they start and end. A place never lies before the one before it. */
function stops(list: string[], r: Rule, now: Color): Stop[] {
  let last = 0
  return list.map((s, i) => {
    const q = split(s, ' '),
      at = q.slice(1).map((p) => {
        const l = p.endsWith('deg') ? { px: 0, k: angle(p) / 360 } : (len(p, r) ?? ZERO)
        return (last = Math.max(last, l.k))
      }),
      own = list.length > 1 ? i / (list.length - 1) : 0,
      from = at[0] ?? Math.max(last, own)
    return { c: color(q[0], now) ?? CLEAR, from, to: at[1] ?? from }
  })
}
function blend(v: string, r: Rule, now: Color, out: Float32Array) {
  const [f] = calls(v)
  if (f?.[0] !== 'linear-gradient') return
  const turn = /deg$/.test(f[1][0]) ? angle(f[1][0]) : 180,
    s = stops(turn === 180 && !/deg$/.test(f[1][0]) ? f[1] : f[1].slice(1), r, now)
  if (s.length < 2) return
  // one colour up to somewhere, another one behind it: "gradient 0 0 / width height no-repeat colour"
  const more = split(v, ' ').slice(1),
    size = more[more.indexOf('/') + 1]
  if (more.includes('/')) {
    const l = len(size, r) ?? ZERO
    out.set(s[0].c, AT.fill)
    out.set(color(more.at(-1)!, now) ?? CLEAR, AT.fill2)
    out.set([2, l.px, l.k, 0], AT.blend)
    return
  }
  out.set(s[0].c, AT.fill)
  out.set(s[1].c, AT.fill2)
  out.set([1, turn, s[0].to, s[1].from], AT.blend)
}
/** "x y blur grow colour", perhaps with "inset". One of each kind is drawn. */
function shadows(v: string | undefined, r: Rule, now: Color, out: Float32Array) {
  if (!v || v === 'none') return
  for (const one of split(v, ',').reverse()) {
    const q = split(one, ' '),
      inside = q.includes('inset'),
      n = q.map((w) => len(w, r)).filter((l): l is Len => !!l),
      c = q.map((w) => color(w, now)).find(Boolean) ?? now
    out.set(c, inside ? AT.inner : AT.shadow)
    out.set([n[0].px, n[1].px, n[2]?.px ?? 0, n[3]?.px ?? 0], inside ? AT.innerAt : AT.shadowAt)
  }
}
/** The parts of a ring that are left to see, the same in every quarter. */
function arcs(v: string | undefined, r: Rule, out: Float32Array) {
  const [f] = v ? calls(v) : []
  if (f?.[0] !== 'conic-gradient') return
  const seen = stops(f[1], r, CLEAR).filter((s) => s.c[3] > 0),
    second = seen[1] ?? seen[0]
  if (!second) return
  const from = second.from * 360
  out.set(
    [
      from > 45 && from < 90 ? from - 90 : from % 90,
      (from > 45 && from < 90 ? -90 : (from % 90) - from) + second.to * 360,
    ],
    AT.arc,
  )
}
function edges(w: Words, r: Rule, now: Color, out: Float32Array) {
  let most = 0
  SIDES.forEach((s, i) => {
    const thick = len(w[`border-${s}-width`] ?? '0px', r)?.px ?? 0,
      c = color(w[`border-${s}-color`] ?? '', now) ?? now
    out[AT.edges + i] = thick
    // one colour goes around the whole box: that of its widest side that can be seen
    if (thick > most && c[3]) {
      most = thick
      out.set(c, AT.edge)
    }
  })
  CORNERS.forEach((c, i) => {
    const l = len(w[`border-${c}-radius`] ?? '0px', r) ?? ZERO
    out[AT.round + i] = l.k ? -l.k : l.px
  })
  const thick = len(w['outline-width'] ?? '0px', r)?.px ?? 0
  if (!thick) return
  out.set(color(w['outline-color'] ?? '', now) ?? now, AT.line)
  out.set([thick, len(w['outline-offset'] ?? '0px', r)?.px ?? 0], AT.lineAt)
}
/** `free` = a box of its own, not a few words in a line. */
export function paint(w: Words, r: Rule, now: Color, free: boolean): Float32Array {
  const out = new Float32Array(NUMBERS),
    c = color(w['background-color'] ?? '', now) ?? CLEAR
  out.set(c, AT.fill)
  out.set(c, AT.fill2)
  if (w['background-image'] && w['background-image'] !== 'none') blend(w['background-image'], r, now, out)
  edges(w, r, now, out)
  shadows(w['box-shadow'], r, now, out)
  arcs(w.mask, r, out)
  const m = turned(w.transform, r)
  out.set(m, AT.matrix)
  const seen = w.opacity === undefined ? 1 : +w.opacity,
    z = +(w['z-index'] ?? 0) || 0
  out.set([0.5, 0.5, seen, z], AT.pivot)
  let bright = 1,
    strong = 1
  for (const [f, a] of calls(w.filter ?? ''))
    if (f === 'brightness') bright *= +a[0]
    else if (f === 'saturate') strong *= +a[0]
  out.set(
    [w.visibility === 'hidden' ? 0 : 1, w['pointer-events'] === 'none' ? 0 : 1, bright, strong],
    AT.state,
  )
  const [f] = calls(w['clip-path'] ?? '')
  if (f?.[0] === 'inset') {
    const q = split(f[1][0], ' ').map((v) => len(v, r)?.k ?? 0)
    out.set([q[0], q[1] ?? q[0], q[2] ?? q[0], q[3] ?? q[1] ?? q[0]], AT.cut)
  }
  out[AT.arc + 2] = w.overflow && w.overflow !== 'visible' ? 1 : 0
  const own =
    (w.position && w.position !== 'static') || z || seen < 1 || (w.transform && w.transform !== 'none')
  out[AT.arc + 3] = free && own ? 1 : 0
  return out
}
/** "drop-shadow(7px 8px 0 ink)" behind words: the last one, which reaches furthest. */
export function shade(w: Words, r: Rule, now: Color): number[] {
  const f = calls(w.filter ?? '')
    .filter(([n]) => n === 'drop-shadow')
    .at(-1)
  if (!f) return [0, 0, 0, 0, 0, 0]
  const q = split(f[1][0], ' '),
    n = q.map((v) => len(v, r)).filter((l): l is Len => !!l),
    c = q.map((v) => color(v, now)).find(Boolean) ?? now
  return [...c, n[0]?.px ?? 0, n[1]?.px ?? 0]
}
