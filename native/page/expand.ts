/** Short forms written out: "margin: 4px 8px" is four lines. */
import { split } from './sheet'

type Out = [string, string][]
const SIDES = ['top', 'right', 'bottom', 'left'],
  CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'],
  STYLES = ['solid', 'dashed', 'dotted', 'none'],
  WIDTH = /^(\d|\.|thin$|medium$|(calc|min|max|clamp)\()/
const four = (v: string) => {
  const q = split(v, ' ')
  return [q[0], q[1] ?? q[0], q[2] ?? q[0], q[3] ?? q[1] ?? q[0]]
}
const sides = (v: string, name: (s: string) => string): Out => four(v).map((q, i) => [name(SIDES[i]), q])

/** "2px solid red" for these sides. */
function border(v: string, on: string[]): Out {
  let width = '3px',
    style = 'none',
    color = 'currentColor'
  for (const w of split(v, ' '))
    if (STYLES.includes(w)) style = w
    else if (WIDTH.test(w)) width = w
    else color = w
  if (style === 'none') width = '0px'
  return on.flatMap((s): Out => [
    [`border-${s}-width`, width],
    [`border-${s}-color`, color],
  ])
}
function font(v: string): Out {
  if (v === 'inherit')
    return ['size', 'weight', 'style']
      .map((k) => [`font-${k}`, v] as [string, string])
      .concat([['line-height', v]])
  const out: Out = [
    ['font-weight', '400'],
    ['font-style', 'normal'],
    ['line-height', 'normal'],
  ]
  for (const w of split(v, ' ')) {
    const m = /^([\d.]+[a-z%]+)(?:\/([\d.]+[a-z%]*))?$/.exec(w)
    if (m) {
      out.push(['font-size', m[1]])
      if (m[2]) out.push(['line-height', m[2]])
      break
    }
    if (w === 'italic') out.push(['font-style', w])
    else out.push(['font-weight', w])
  }
  return out
}
function flex(v: string): Out {
  const q = v === 'none' ? ['0', '0', 'auto'] : v === 'auto' ? ['1', '1', 'auto'] : split(v, ' ')
  const basis = q[2] ?? (q[1] && !/^[\d.]+$/.test(q[1]) ? q[1] : '0%')
  return [
    ['flex-grow', q[0]],
    ['flex-shrink', q[1] && /^[\d.]+$/.test(q[1]) ? q[1] : '1'],
    ['flex-basis', basis === '0' ? '0%' : basis],
  ]
}
/** "'a b' auto 'c b' 1fr / 1fr auto" */
function grid(v: string): Out {
  const [rows, columns] = split(v, '/'),
    areas: string[] = [],
    tall: string[] = []
  for (const w of split(rows, ' '))
    if (/^['"]/.test(w)) {
      if (areas.length > tall.length) tall.push('auto')
      areas.push(w.slice(1, -1))
    } else tall.push(w)
  if (areas.length > tall.length) tall.push('auto')
  return [
    ['grid-template-areas', areas.join('|') || 'none'],
    ['grid-template-rows', tall.join(' ')],
    ['grid-template-columns', columns ?? 'none'],
  ]
}
function background(v: string): Out {
  const image = /gradient\(/.test(v)
  return [
    ['background-image', image ? v : 'none'],
    ['background-color', image || v === 'none' ? 'transparent' : v],
  ]
}
function outline(v: string): Out {
  return border(v, ['x']).map(([k, q]) => [k.replace('border-x', 'outline'), q])
}
const two = (v: string, a: string, b: string): Out => {
  const q = split(v, ' ')
  return [
    [a, q[0]],
    [b, q[1] ?? q[0]],
  ]
}
const SHORT: Record<string, (v: string) => Out> = {
  margin: (v) => sides(v, (s) => `margin-${s}`),
  padding: (v) => sides(v, (s) => `padding-${s}`),
  inset: (v) => sides(v, (s) => s),
  'margin-block': (v) => two(v, 'margin-top', 'margin-bottom'),
  'margin-inline': (v) => two(v, 'margin-left', 'margin-right'),
  'padding-block': (v) => two(v, 'padding-top', 'padding-bottom'),
  'padding-inline': (v) => two(v, 'padding-left', 'padding-right'),
  'inset-inline': (v) => two(v, 'left', 'right'),
  'inset-block': (v) => two(v, 'top', 'bottom'),
  border: (v) => border(v, SIDES),
  'border-block': (v) => border(v, ['top', 'bottom']),
  'border-inline': (v) => border(v, ['left', 'right']),
  'border-top': (v) => border(v, ['top']),
  'border-right': (v) => border(v, ['right']),
  'border-bottom': (v) => border(v, ['bottom']),
  'border-left': (v) => border(v, ['left']),
  'border-width': (v) => sides(v, (s) => `border-${s}-width`),
  'border-color': (v) => sides(v, (s) => `border-${s}-color`),
  'border-style': () => [],
  'border-radius': (v) => four(v).map((q, i) => [`border-${CORNERS[i]}-radius`, q]),
  font,
  flex,
  background,
  outline,
  'grid-template': grid,
  'flex-flow': (v) => split(v, ' ').map((q) => [q.includes('wrap') ? 'flex-wrap' : 'flex-direction', q]),
  gap: (v) => two(v, 'row-gap', 'column-gap'),
  'place-items': (v) => two(v, 'align-items', 'justify-items'),
  'place-content': (v) => two(v, 'align-content', 'justify-content'),
  'place-self': (v) => two(v, 'align-self', 'justify-self'),
  'overflow-x': (v) => [['overflow', v]],
  'overflow-y': (v) => [['overflow', v]],
}
const known = new Map<string, Out>()
export function expand(name: string, v: string): Out {
  const how = SHORT[name]
  if (!how) return [[name, v]]
  const key = name + ':' + v
  let out = known.get(key)
  if (!out) {
    out = how(v)
    // "inherit" goes for every part
    known.set(key, out)
  }
  return out
}
