/** Words in a box: which pieces a text is made of, and how each is written. */
import { native } from '../engine'
import type { Element } from './element'
import type { Look } from './look'
import type { Node } from './node'
import { AT, shade } from './paint'
import type { Color } from './values'

export type Run = { words: string; look: Look; /** A small box around it, as for a key. */ box: Look | null }
const INK = 28

/** All words of these nodes, with the look of whatever they are in. */
export function runs(
  list: Node[],
  up: Look,
  lookOf: (el: Element) => Look | null,
  box: Look | null = null,
): Run[] {
  const out: Run[] = []
  for (const c of list) {
    if (c.nodeType === 3) out.push({ words: c.nodeValue ?? '', look: up, box })
    else {
      const el = c as Element,
        l = lookOf(el)
      if (!l || l.flow === 'none') continue
      if (el.localName === 'br') out.push({ words: '\n', look: up, box: null })
      else out.push(...runs(el.childNodes, l, lookOf, l.paint[AT.fill + 3] || l.paint[AT.edges] ? l : box))
    }
  }
  return out
}
/** White space counts once, and not at all at the ends. */
export function tidy(list: Run[]): Run[] {
  let before = ' '
  const out = list.map((r) => {
    let words =
      r.look.words['white-space'] === 'pre-wrap'
        ? r.words
        : r.words.replace(/[ \t\r]*\n[ \t\r]*/g, r.words === '\n' ? '\n' : ' ').replace(/[ \t\r]+/g, ' ')
    if (/[ \n]$/.test(before) && words[0] === ' ') words = words.slice(1)
    if (words) before = words
    return { ...r, words: r.look.letters.caps ? words.toUpperCase() : words }
  })
  const last = out.at(-1)
  if (last && last.words !== '\n') last.words = last.words.replace(/ $/, '')
  return out.filter((r) => r.words)
}
const set = (to: Float32Array, at: number, c: Color | Float32Array) => to.set(c, at)
/** Sends the words of a box to the engine. */
export function write(id: number, list: Run[], l: Look) {
  const inks = new Float32Array(list.length * INK)
  list.forEach((r, i) => {
    const at = i * INK,
      q = r.look.letters
    inks.set([q.size, q.weight, q.lean, q.space], at)
    // hidden words keep their place
    if (r.look.words.visibility !== 'hidden') {
      set(inks, at + 4, q.color)
      set(inks, at + 8, q.strokeColor)
    }
    inks.set([q.stroke, +q.even, 0, 0], at + 12)
    if (!r.box) return
    const p = r.box.paint,
      n = (k: string) => parseFloat(r.box!.words[k] ?? '0') || 0
    inks[at + 14] = p[AT.edges]
    inks[at + 15] = p[AT.round]
    set(inks, at + 16, p.subarray(AT.fill, AT.fill + 4))
    set(inks, at + 20, p.subarray(AT.edge, AT.edge + 4))
    inks.set([n('padding-left'), n('padding-top'), n('margin-left'), 0], at + 24)
  })
  // the tallest line counts, as in a browser
  const high = Math.max(
    l.letters.line,
    ...list.map((r) => (r.look.letters.size > l.letters.size ? r.look.letters.line : 0)),
  )
  native.ui.text(
    id,
    list.map((r) => r.words),
    inks,
    new Float32Array([high, l.align, +l.wraps, +l.even, +l.dots, ...shade(l.words, l.rule, l.letters.color)]),
  )
}
