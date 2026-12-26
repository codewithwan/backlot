/** The parts as plain elements, for a page without any framework. The names of the classes are the contract: whoever draws with React or
    anything else gives the same names and has the same look. */
import { type Groups, inOrder } from './groups'
import { keep, kept } from './keep'
import { type Sign, sign } from './signs'

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '', inside: Node[] = []) {
  const e = document.createElement(tag)
  if (name) e.className = name
  if (text) e.textContent = text
  e.append(...inside)
  return e
}
export type Say = { on?: boolean; kind?: 'main' | 'quiet' | 'bad'; wide?: boolean; sign?: Sign; tip?: string }
export const btnName = ({ on, kind, wide }: Say, bare = false) =>
  ['lu-btn', on && 'is-on', kind && `is-${kind}`, wide && 'is-wide', bare && 'is-sign']
    .filter(Boolean)
    .join(' ')
/** A button. Without a text its tip is its name. */
export function button(text: string, press: () => void, say: Say = {}) {
  const b = el('button', btnName(say, !text))
  b.type = 'button'
  if (say.sign) b.append(sign(say.sign))
  if (text) b.append(el('span', '', text))
  if (say.tip) b.dataset.luTip = say.tip
  if (!text) b.setAttribute('aria-label', say.tip ?? '')
  if (say.on !== undefined) b.setAttribute('aria-pressed', String(say.on))
  b.onclick = press
  return b
}
/** A row of choices; `seg` = few and short ones, as one piece. */
export const chips = <T>(
  list: readonly (readonly [T, string])[],
  now: T | null,
  on: (v: T) => void,
  seg = false,
) =>
  el(
    'div',
    seg ? 'lu-seg' : 'lu-chips',
    '',
    list.map(([v, name]) => button(name, () => on(v), { on: v === now })),
  )
/** The two ways to look at it, the other one first. */
export const ways = ({ name, here }: { name: string; here: string }, go: () => void) =>
  chips(
    [
      ['other', name],
      ['here', here],
    ] as const,
    'here',
    (k) => k === 'other' && go(),
    true,
  )
export const row = (name: string, v: string | Node) => {
  const d = el('div', 'lu-row')
  d.append(el('span', '', name), typeof v === 'string' ? el('span', '', v) : v)
  return d
}
export const sub = (text: string) => el('h4', 'lu-sub', text)
export const note = (text: string) => el('p', 'lu-note', text)
export const badge = (text: string, how: '' | 'bad' | 'good' = '') =>
  el('span', `lu-badge${how && ` is-${how}`}`, text)
export const keyHint = (text: string) => el('kbd', 'lu-key', text)
export const empty = (text: string, inside: Node[] = []) => el('div', 'lu-empty', '', [note(text), ...inside])
export function meter(name: string, share: number) {
  const bar = el('i'),
    box = el('span', 'lu-meter', '', [bar])
  bar.style.width = `${Math.round(share * 100)}%`
  box.setAttribute('role', 'meter')
  box.setAttribute('aria-label', name)
  box.setAttribute('aria-valuenow', String(Math.round(share * 100)))
  return box
}
/** A line to take along: a press copies it. */
export function code(text: string) {
  const b = button(
    '',
    () => void navigator.clipboard?.writeText(text).then(() => (b.dataset.luTip = 'Copied')),
  )
  b.className = 'lu-btn lu-code'
  b.textContent = text
  b.dataset.luTip = 'Press to copy'
  return b
}
export function toggle(name: string, on: boolean, set: (on: boolean) => void) {
  const b = el('button', 'lu-toggle', '', [el('span', '', name), el('i')])
  b.type = 'button'
  b.setAttribute('role', 'switch')
  b.setAttribute('aria-checked', String(on))
  b.onclick = () => {
    on = !on
    b.setAttribute('aria-checked', String(on))
    set(on)
  }
  return b
}
/** A whole number or a small one, with a button on each side. */
export function number(name: string, v: number, set: (v: number) => void, step = 1, min = 0) {
  const box = el('input', 'lu-text'),
    put = (to: number) => {
      if (!Number.isFinite(to)) return
      v = Math.max(min, +to.toFixed(3))
      box.value = String(v)
      set(v)
    }
  box.inputMode = 'decimal'
  box.value = String(v)
  box.setAttribute('aria-label', name)
  box.onchange = () => put(Number(box.value.replace(',', '.')))
  const less = button('−', () => put(v - step)),
    more = button('+', () => put(v + step))
  less.setAttribute('aria-label', `${name}, less`)
  more.setAttribute('aria-label', `${name}, more`)
  return row(name, el('span', 'lu-number', '', [less, box, more]))
}
export type Head = { count?: string | number; bad?: boolean; shut?: boolean }
/** Something that folds. `id` is what its state is remembered by, for everything that has a group of that name. */
export function group(id: string, name: string, inside: Node[], { count, bad, shut }: Head = {}) {
  const body = el('div', 'lu-group-body', '', inside),
    head = el('button', 'lu-group-head', '', [sign('open'), el('span', '', name)]),
    put = (on: boolean) => {
      head.setAttribute('aria-expanded', String(on))
      body.hidden = !on
      body.style.display = on ? '' : 'none'
    }
  head.type = 'button'
  if (count !== undefined) head.append(el('span', `lu-count${bad ? ' is-bad' : ''}`, String(count)))
  // without a name it is only for now
  put(id ? kept(id, !shut) : !shut)
  head.onclick = () => {
    const on = !!body.hidden
    if (id) keep(id, on)
    put(on)
  }
  return el('section', 'lu-group', '', [head, body])
}
/** The whole right side at once. */
export const inspector = (of: Groups<Node[]>) =>
  inOrder(of).map((g) => group(`side/${g.id}`, g.name, g.inside, g))
