/** Turns the elements of a page into the boxes of the engine. An element is one box; loose words between others get one too. */
import { native } from '../engine'
import type { Element } from './element'
import type { Look } from './look'
import type { Node } from './node'
import { AT, NUMBERS } from './paint'
import { hide, show } from './photo'
import { len } from './values'
import { type Run, runs, tidy, write } from './words'

/** What the page keeps about an element. */
export type Box = {
  id: number
  el: Element | null
  look: Look
  /** Its painted numbers as they are shown now. */ shown: Float32Array
  sent: string
  /** What the engine has been told about its contents. */ holds: string
  kids: string
  /** Width by height, for a drawing whose other side follows from the first. */ ratio: string
  /** Boxes for loose words, used again and again. */ loose: number[]
  before: Box | null
  after: Box | null
}
const PLAIN = new Float32Array(NUMBERS)
PLAIN.set([1, 0, 0, 1], AT.matrix)
PLAIN.set([0.5, 0.5, 1, 0], AT.pivot)
PLAIN.set([1, 0, 1, 1], AT.state)

let ids = 1
export const newId = () => {
  native.ui.make(++ids)
  return ids
}
export const newBox = (el: Element | null, look: Look): Box => ({
  id: newId(),
  el,
  look,
  shown: look.paint,
  sent: '',
  holds: '',
  kids: '',
  ratio: '',
  loose: [],
  before: null,
  after: null,
})
/** Points, not a drawing: a PNG of the game, or a photo the player has taken. It belongs to all who show it, so it has to know when one of them goes. */
const PNG = /^photo:|\.png$/i
const letGo = (b: Box) => PNG.test(b.holds) && hide(b.holds)
export function drop(b: Box) {
  letGo(b)
  for (const id of [b.id, ...b.loose, ...[b.before, b.after].flatMap((q) => (q ? [q.id, ...q.loose] : []))]) {
    native.ui.forget(id)
    said.delete(id)
  }
}

/** Drawings and windows: things that are not made of words. Says whether it was one. */
function solid(b: Box, el: Element): boolean {
  const say = (key: string, f: () => void) => {
    if (b.holds !== key) {
      letGo(b)
      f()
    }
    b.holds = key
    return true
  }
  switch (el.localName) {
    case 'svg': {
      const c = b.look.letters.color,
        rgb = `rgba(${c.slice(0, 3).map((v) => Math.round(v * 255))},${c[3]})`,
        text = drawing(el).replaceAll('currentColor', rgb)
      const [w, h] = natural(text)
      b.ratio = drawn(b.look, w, h)
      return say(text, () => native.ui.picture(b.id, text, w, h))
    }
    case 'img': {
      const src = el.getAttribute('src') ?? ''
      return say(src, () => {
        if (PNG.test(src)) {
          const p = show(src)
          // a photo can be thrown away behind our back
          if (!p && !src.startsWith('photo:')) native.log(`wrong: there is no picture ${src}`)
          b.ratio = p ? drawn(b.look, p.w, p.h) : ''
          return p ? native.ui.canvas(b.id, p.id) : native.ui.boxes(b.id)
        }
        const text = native.asset(src.replace(/^\//, '')) ?? '',
          [w, h] = natural(text)
        if (!text) native.log(`wrong: there is no picture ${src}`)
        b.ratio = drawn(b.look, w, h)
        native.ui.picture(b.id, text, w, h)
      })
    }
    case 'canvas': {
      if (el.hasAttribute('data-world')) return say('world', () => native.ui.hole(b.id))
      const c = el as unknown as { width: number; height: number; sketch: { id: number } | null },
        id = c.sketch?.id
      b.ratio = drawn(b.look, c.width, c.height)
      return id ? say('canvas' + id, () => native.ui.canvas(b.id, id)) : true
    }
  }
  return false
}
/** A drawing keeps its shape: one side follows from the other, and it only shrinks as a whole. */
function drawn(l: Look, w: number, h: number): string {
  const set = (k: string) => !!l.words[k] && l.words[k] !== 'auto',
    most = (k: string) =>
      l.words[k] && l.words[k] !== 'none' ? (len(l.words[k], l.rule, Infinity)?.px ?? Infinity) : Infinity
  if (l.words['aspect-ratio'] || (set('width') && set('height'))) return ''
  const keeps = `;aspect-ratio:${w} / ${h}`
  if (set('width') || set('height')) return keeps
  const k = Math.min(1, (most('max-width') || Infinity) / w, (most('max-height') || Infinity) / h)
  return `${keeps};width:${w * k}px`
}
/** How large a drawing is when nobody says anything. */
function natural(svg: string): [number, number] {
  const head = svg.slice(0, svg.indexOf('>', svg.indexOf('<svg'))),
    n = (k: string) => +(new RegExp(` ${k}="([\\d.]+)(px)?"`).exec(head)?.[1] ?? 0),
    box = / viewBox="[\d.-]+[ ,]+[\d.-]+[ ,]+([\d.]+)[ ,]+([\d.]+)"/.exec(head)
  return [n('width') || +(box?.[1] ?? 24), n('height') || +(box?.[2] ?? 24)]
}
/** An element of a drawing, written out again. */
function drawing(el: Element): string {
  const name = el.localName,
    more = name === 'svg' ? ' xmlns="http://www.w3.org/2000/svg"' : '',
    q = el.attributes
      .filter((a) => a.name !== 'xmlns')
      .map((a) => ` ${a.name}="${a.value.replaceAll('"', "'")}"`)
  return `<${name}${more}${q.join('')}>${el.children.map(drawing).join('')}</${name}>`
}

export type Find = (el: Element) => Box | null
type Piece = { box: Box } | { words: Run[] } | { row: Piece[] }
const ATOMS = ['svg', 'img', 'canvas', 'input', 'textarea']
/** Words, and things with words in them, that can stand in a line of text. */
function inline(c: Node, find: Find): boolean {
  if (c.nodeType === 3) return true
  const el = c as Element,
    l = find(el)?.look
  if (el.localName === 'br') return true
  return (
    !!l &&
    !l.out &&
    l.flow === 'inline' &&
    !ATOMS.includes(el.localName) &&
    el.childNodes.every((q) => inline(q, find))
  )
}
/** What is in a box, in order: other boxes, and stretches of words. */
function pieces(b: Box, el: Element, find: Find): Piece[] {
  const out: Piece[] = [],
    row = b.look.flow === 'flex' || b.look.flow === 'grid'
  let open: Node[] = []
  const flush = () => {
    const words = tidy(runs(open, b.look, (q) => find(q)?.look ?? null))
    if (words.length) out.push({ words })
    open = []
  }
  if (b.before) out.push({ box: b.before })
  for (const c of el.childNodes) {
    if (c.nodeType === 3 || (!row && inline(c, find))) {
      open.push(c)
      continue
    }
    const q = find(c as Element)
    if (!q || q.look.flow === 'none') continue
    // something that floats does not end a line
    if (!q.look.out) flush()
    out.push({ box: q })
  }
  flush()
  if (b.after) out.push({ box: b.after })
  return out
}
/** Tells the engine what is in a box. */
export function contents(b: Box, find: Find) {
  const { el, look: l } = b
  if (!el || l.flow === 'none' || solid(b, el)) return arrange(b, b.ratio)
  const typed = 'typed' in el ? (el as unknown as { value: string }).value : '',
    all: Piece[] =
      'typed' in el
        ? [{ words: [{ words: typed || (el.getAttribute('placeholder') ?? ''), look: l, box: null }] }]
        : pieces(b, el, find),
    only = all.length === 1 && 'words' in all[0] ? all[0].words : null,
    flow = all.filter((p) => !('box' in p) || !p.box.look.out)
  if (only && el.localName !== 'button' && l.flow !== 'flex' && l.flow !== 'grid') {
    tell(b, b.id, only)
    return arrange(b, '')
  }
  if (b.holds) native.ui.boxes(b.id)
  b.holds = ''
  let n = 0
  const put = (id: number, list: Piece[]) => {
    const kids = list.map((p) => {
      if ('box' in p) return { id: p.box.id, order: p.box.look.order }
      const own = (b.loose[n++] ??= loose())
      if ('row' in p) {
        native.ui.style(own, 'display:block' + line(l))
        said.set(own, '')
        put(own, p.row)
      } else {
        native.ui.style(own, 'display:block')
        tell(null, own, p.words, l)
      }
      return { id: own, order: 0 }
    })
    const all = kids.sort((p, q) => p.order - q.order).map((k) => k.id),
      key = all.join()
    if ((id === b.id ? b.kids : lines.get(id)) === key) return
    if (id === b.id) b.kids = key
    else lines.set(id, key)
    native.ui.kids(id, all)
  }
  put(b.id, l.flow === 'block' || l.flow === 'inline-block' ? lined(all) : all)
  arrange(b, more(b, flow))
}
const small = (p: Piece) =>
  'box' in p && ['inline', 'inline-block'].includes(p.box.look.flow) && !p.box.look.out
/** Between boxes that take the whole width, whatever stands in a line gets a row of its own. */
function lined(all: Piece[]): Piece[] {
  if (!all.some(small) || all.every((p) => small(p) || !('box' in p) || p.box.look.out)) return all
  const out: Piece[] = []
  let row: Piece[] = []
  const flush = () => {
    if (row.some(small)) out.push({ row })
    else out.push(...row)
    row = []
  }
  for (const p of all)
    if ('box' in p && !small(p)) {
      if (!p.box.look.out) flush()
      out.push(p)
    } else row.push(p)
  flush()
  return out
}
const line = (l: Look) =>
  `;display:flex;flex-wrap:${l.wraps ? 'wrap' : 'nowrap'};align-items:center;align-content:center;justify-content:${['flex-start', 'center', 'flex-end'][l.align]}`
/** Things that stand in a line of text, such as an icon before a word, are laid out as a row; a button keeps its words in the middle. */
function more(b: Box, flow: Piece[]): string {
  const { flow: f } = b.look
  if (f === 'flex' || f === 'grid') return ''
  if (flow.some(small) && flow.every((p) => small(p) || 'words' in p)) return line(b.look)
  return b.el?.localName === 'button'
    ? `;display:flex;flex-direction:column;justify-content:center;align-items:stretch`
    : ''
}
function loose() {
  const id = newId()
  native.ui.style(id, 'display:block')
  native.ui.paint(id, PLAIN)
  return id
}
const said = new Map<number, string>(),
  lines = new Map<number, string>()
function tell(b: Box | null, id: number, words: Run[], l = b!.look) {
  if (!b && lines.delete(id)) native.ui.kids(id, [])
  const key =
    words.map((r) => `${r.words}\u0001${keyOf(r.look)}${r.box ? keyOf(r.box) : ''}`).join('\u0002') + keyOf(l)
  if ((b ? b.holds : said.get(id)) === key) return
  if (b) b.holds = key
  else said.set(id, key)
  if (b?.kids) native.ui.kids(id, [])
  if (b) b.kids = ''
  write(id, words, l)
}
/** Looks are made anew whenever anything changes, so their names stand for all of it. */
const names = new WeakMap<Look, number>()
let count = 0
function keyOf(l: Look) {
  let n = names.get(l)
  if (n === undefined) names.set(l, (n = ++count))
  return '#' + n
}
function arrange(b: Box, extra: string) {
  const text = b.look.place + extra
  if (b.sent === text) return
  b.sent = text
  const wrong = native.ui.style(b.id, text)
  if (wrong) console.warn(`${b.el?.localName}.${b.el?.className}: ${wrong}`)
}
