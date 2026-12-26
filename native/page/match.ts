/** Whether a selector is meant for an element, and whether its condition holds. */
import type { Element } from './element'
import type { Part, Selector } from './sheet'

const among = (el: Element) => el.parentElement?.children ?? [el]
const every = (i: number, [a, b]: [number, number]) => (a ? (i - b) / a >= 0 && (i - b) % a === 0 : i === b)

function state(el: Element, [name, inside, step]: Part['is'][number]): boolean {
  switch (name) {
    case 'hover':
    case 'active':
      return el.held[name]
    case 'focus':
      return el.ownerDocument.activeElement === el
    case 'focus-visible':
      return el.ownerDocument.activeElement === el && el.ownerDocument.byKeys
    case 'disabled':
      return el.hasAttribute('disabled')
    case 'root':
      return el === el.ownerDocument.documentElement
    case 'empty':
      return !el.childNodes.length
    case 'first-child':
      return among(el)[0] === el
    case 'last-child':
      return among(el).at(-1) === el
    case 'nth-child':
      return every(among(el).indexOf(el) + 1, step!)
    case 'nth-last-child':
      return every(among(el).length - among(el).indexOf(el), step!)
    case 'not':
      return !inside!.some((s) => matches(el, s))
    case 'is':
    case 'where':
      return inside!.some((s) => matches(el, s))
    case 'has':
      return el.all().some((q) => inside!.some((s) => matches(q, s)))
  }
  return false
}
export function fits(el: Element, p: Part): boolean {
  if (p.tag && p.tag !== el.localName) return false
  if (p.id && p.id !== el.id) return false
  for (const c of p.cls) if (!el.classes.has(c)) return false
  for (const [k, v] of p.attr) {
    const q = el.getAttribute(k)
    if (q === null || (v !== null && q !== v)) return false
  }
  for (const s of p.is) if (!state(el, s)) return false
  return true
}
/** From right to left: the last part is the element itself. */
export function matches(el: Element, s: Selector, i = s.parts.length - 1): boolean {
  if (!fits(el, s.parts[i])) return false
  if (!i) return true
  const tie = s.ties[i]
  if (tie === '>') return !!el.parentElement && matches(el.parentElement, s, i - 1)
  if (tie === ' ') {
    for (let q = el.parentElement; q; q = q.parentElement) if (matches(q, s, i - 1)) return true
    return false
  }
  const all = among(el),
    at = all.indexOf(el)
  if (tie === '+') return at > 0 && matches(all[at - 1], s, i - 1)
  return all.slice(0, at).some((q) => matches(q, s, i - 1))
}

/** The window, for conditions such as "(max-width: 660px) or (max-height: 540px)". */
export type Room = { w: number; h: number; touch: boolean }
function one(c: string, r: Room): boolean {
  const [k, v] = c.split(':').map((s) => s.trim())
  switch (k) {
    case 'max-width':
      return r.w <= parseFloat(v)
    case 'min-width':
      return r.w >= parseFloat(v)
    case 'max-height':
      return r.h <= parseFloat(v)
    case 'min-height':
      return r.h >= parseFloat(v)
    case 'orientation':
      return (v === 'portrait') === r.h >= r.w
    case 'pointer':
      return (v === 'coarse') === r.touch
    case 'hover':
      return (v === 'hover') !== r.touch
  }
  return false
}
export function holds(when: string, r: Room): boolean {
  const q = when.match(/\([^()]*\)|and|or/g) ?? []
  let is = false,
    link = 'or'
  for (const w of q)
    if (w === 'and' || w === 'or') link = w
    else {
      const now = one(w.slice(1, -1), r)
      is = link === 'and' ? is && now : is || now
    }
  return is
}
