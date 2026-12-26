/** Lengths and colours as they are written in a style sheet, turned into numbers. */
import { split } from './sheet'

/** What a length is measured with. */
export type Rule = {
  em: number
  zoom: number
  /** The window. */ w: number
  h: number
}
/** A length in points, and a share of whatever is around it. */
export type Len = { px: number; k: number }
const add = (a: Len, b: Len, s = 1): Len => ({ px: a.px + b.px * s, k: a.k + b.k * s })

/** `whole` = what a share is a share of, when only points will do. */
export function len(v: string, r: Rule, whole = 0): Len | null {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)([a-z%]*)$/i.exec(v)
  if (m) {
    if (m[2] === '%') return { px: 0, k: +m[1] / 100 }
    const one = unit(m[2], r)
    return one === null ? null : { px: +m[1] * one, k: 0 }
  }
  const f = /^([a-z-]+)\((.*)\)$/i.exec(v)
  if (!f) return null
  if (f[1] === 'env') {
    const after = split(f[2], ',')[1]
    return after ? len(after, r, whole) : { px: 0, k: 0 }
  }
  if (f[1] === 'calc') return sum(f[2], r, whole)
  const pick = PICK[f[1]],
    all = split(f[2], ',').map((q) => sum(q, r, whole))
  if (!pick || all.some((q) => !q)) return null
  // different kinds can only be compared once the shares are points
  return all.every((q) => !q!.px)
    ? { px: 0, k: pick(all.map((q) => q!.k)) }
    : { px: pick(all.map((q) => q!.px + q!.k * whole)), k: 0 }
}
const PICK: Record<string, (n: number[]) => number> = {
  min: (n) => Math.min(...n),
  max: (n) => Math.max(...n),
  clamp: (n) => Math.max(n[0], Math.min(n[1], n[2])),
}
/** How many points one of these is. */
function unit(name: string, r: Rule): number | null {
  switch (name) {
    case '':
      return 1
    case 'px':
      return r.zoom
    case 'em':
      return r.em
    case 'rem':
      return 16 * r.zoom
    case 'ch':
      return r.em * 0.6
    case 'cqw':
    case 'vw':
    case 'dvw':
      return r.w / 100
    case 'cqh':
    case 'vh':
    case 'dvh':
      return r.h / 100
  }
  return null
}
/** "100% - 2 * 14px": first the parts between + and -, then those between * and /. */
function sum(v: string, r: Rule, whole: number): Len | null {
  let out: Len | null = null,
    sign = 1,
    part: string[] = []
  const flush = () => {
    const q = product(part, r, whole)
    part = []
    if (!q) return false
    out = add(out ?? { px: 0, k: 0 }, q, sign)
    return true
  }
  for (const w of split(v, ' '))
    if ((w === '+' || w === '-') && part.length) {
      if (!flush()) return null
      sign = w === '+' ? 1 : -1
    } else part.push(w)
  return flush() ? out : null
}
function product(q: string[], r: Rule, whole: number): Len | null {
  let out: Len | null = null,
    how = '*'
  for (const w of q) {
    if (w === '*' || w === '/') {
      how = w
      continue
    }
    const l = w.startsWith('(') ? sum(w.slice(1, -1), r, whole) : len(w, r, whole)
    if (!l) return null
    if (!out) out = l
    else if (how === '/') out = { px: out.px / l.px, k: out.k / l.px }
    else {
      // one of the two is a bare number
      const n: Len = l.k || /[a-z%)]$/i.test(w) ? l : out,
        by: number = n === l ? out.px : l.px
      out = { px: n.px * by, k: n.k * by }
    }
  }
  return out
}
/** Mixed with a share it needs to know what is around it. */
export const mixed = (v: string) => /(calc|min|max|clamp)\(/.test(v) && v.includes('%')

export type Color = readonly [number, number, number, number]
const NAMES: Record<string, Color> = {
    transparent: [0, 0, 0, 0],
    white: [1, 1, 1, 1],
    black: [0, 0, 0, 1],
  },
  known = new Map<string, Color | null>()
function parse(v: string): Color | null {
  if (NAMES[v]) return NAMES[v]
  if (v[0] === '#') {
    const h = v.length < 6 ? [...v.slice(1)].map((c) => c + c) : (v.slice(1).match(/../g) ?? []),
      n = h.map((q) => parseInt(q, 16) / 255)
    return n.length < 3 || n.some(isNaN) ? null : [n[0], n[1], n[2], n[3] ?? 1]
  }
  const m = /^rgba?\((.*)\)$/.exec(v)
  if (!m) return null
  const n = m[1].split(/[\s,/]+/).filter(Boolean),
    c = n.slice(0, 3).map((q) => (q.endsWith('%') ? parseFloat(q) / 100 : +q / 255)),
    a = n[3] === undefined ? 1 : n[3].endsWith('%') ? parseFloat(n[3]) / 100 : +n[3]
  return [c[0], c[1], c[2], a]
}
export function color(v: string, now: Color): Color | null {
  if (v === 'currentColor' || v === 'currentcolor') return now
  let c = known.get(v)
  if (c === undefined) known.set(v, (c = parse(v)))
  return c
}
/** Puts what a name stands for in its place. */
export function fill(v: string, vars: Record<string, string>): string {
  for (let i = 0; i < 20; i++) {
    const at = v.lastIndexOf('var(')
    if (at < 0) return v
    let to = at,
      deep = 0
    for (; to < v.length; to++)
      if (v[to] === '(') deep++
      else if (v[to] === ')' && !--deep) break
    const inside = v.slice(at + 4, to),
      comma = inside.indexOf(','),
      name = (comma < 0 ? inside : inside.slice(0, comma)).trim()
    v = v.slice(0, at) + (vars[name] ?? (comma < 0 ? '' : inside.slice(comma + 1).trim())) + v.slice(to + 1)
  }
  return v
}
