/** One element: its names, its attributes, what is in it, and where it stands. */
import type { Document } from './dom'
import type { Happening } from './events'
import { matches } from './match'
import { Node, Text } from './node'
import { selectors } from './sheet'
import { type Style, styleOf } from './style'

export class Element extends Node {
  localName: string
  tagName: string
  id = ''
  classes = new Set<string>()
  private words = ''
  private attrs = new Map<string, string>()
  /** What is written on the element itself. */
  own = new Map<string, string>()
  readonly style: Style = styleOf(this)
  held = { hover: false, active: false }
  private rolled = 0
  constructor(
    doc: Document,
    name: string,
    public namespaceURI = 'http://www.w3.org/1999/xhtml',
  ) {
    super(doc)
    this.localName = name
    this.tagName = this.nodeName = namespaceURI.endsWith('svg') ? name : name.toUpperCase()
  }
  get children(): Element[] {
    return this.childNodes.filter((c): c is Element => c.nodeType === 1)
  }
  /** Everything inside, in order. */
  all(): Element[] {
    return this.children.flatMap((c) => [c, ...c.all()])
  }
  private cut(c: Node) {
    const at = this.childNodes.indexOf(c)
    if (at >= 0) this.childNodes.splice(at, 1)
    c.parentNode = null
  }
  insertBefore<T extends Node>(c: T, before: Node | null): T {
    if (c.parentNode) {
      const from = c.parentNode
      from.cut(c)
      if (from !== this) this.ownerDocument.watcher.tree(from)
    }
    const at = before ? this.childNodes.indexOf(before) : -1
    if (at < 0) this.childNodes.push(c)
    else this.childNodes.splice(at, 0, c)
    c.parentNode = this
    if (c instanceof Element) this.ownerDocument.watcher.look(c)
    this.ownerDocument.watcher.tree(this)
    return c
  }
  appendChild<T extends Node>(c: T): T {
    return this.insertBefore(c, null)
  }
  removeChild<T extends Node>(c: T): T {
    this.cut(c)
    if (this.ownerDocument.activeElement && c.contains(this.ownerDocument.activeElement))
      this.ownerDocument.focusOn(null)
    this.ownerDocument.watcher.tree(this)
    return c
  }
  remove() {
    this.parentNode?.removeChild(this)
  }
  /** As if somebody had pressed it. */
  click() {
    if (this.disabled) return
    this.dispatchEvent({ type: 'click', bubbles: true, button: 0, detail: 1 } as unknown as Happening)
  }
  get textContent(): string {
    return super.textContent
  }
  set textContent(v: string) {
    for (const c of this.childNodes) c.parentNode = null
    this.childNodes = []
    if (v) this.appendChild(new Text(this.ownerDocument, v))
    else this.ownerDocument.watcher.tree(this)
  }
  get className() {
    return this.words
  }
  set className(v: string) {
    if (v === this.words) return
    this.words = v
    this.classes = new Set(v.split(/\s+/).filter(Boolean))
    this.ownerDocument.watcher.look(this)
  }
  get classList() {
    const put = () => (this.className = [...this.classes].join(' '))
    return {
      add: (...c: string[]) =>
        void (
          c.some((k) => !this.classes.has(k)) && ((this.classes = new Set([...this.classes, ...c])), put())
        ),
      remove: (...c: string[]) =>
        void (
          c.some((k) => this.classes.has(k)) &&
          ((this.classes = new Set([...this.classes].filter((k) => !c.includes(k)))), put())
        ),
      toggle: (c: string, on = !this.classes.has(c)) =>
        on ? this.classList.add(c) : this.classList.remove(c),
      contains: (c: string) => this.classes.has(c),
    }
  }
  getAttribute(k: string): string | null {
    return k === 'class' ? this.words : (this.attrs.get(k) ?? null)
  }
  hasAttribute(k: string) {
    return this.attrs.has(k)
  }
  setAttribute(k: string, v: unknown): void {
    const text = String(v)
    if (k === 'class') return void (this.className = text)
    if (k === 'style') return void (this.style.cssText = text)
    if (this.attrs.get(k) === text) return
    this.attrs.set(k, text)
    if (k === 'id') this.id = text
    this.ownerDocument.watcher.look(this, k)
  }
  removeAttribute(k: string) {
    if (k === 'class') this.className = ''
    else if (this.attrs.delete(k)) this.ownerDocument.watcher.look(this, k)
  }
  get attributes() {
    return [...this.attrs].map(([name, value]) => ({ name, value }))
  }
  get disabled() {
    return this.attrs.has('disabled')
  }
  matches(s: string) {
    return selectors(s).some((q) => matches(this, q))
  }
  closest(s: string): Element | null {
    const list = selectors(s)
    for (let q: Element | null = this; q; q = q.parentElement) if (list.some((l) => matches(q!, l))) return q
    return null
  }
  querySelectorAll(s: string) {
    const list = selectors(s)
    return this.all().filter((q) => list.some((l) => matches(q, l)))
  }
  querySelector(s: string) {
    return this.querySelectorAll(s)[0] ?? null
  }
  getBoundingClientRect() {
    const [x, y, width, height] = this.ownerDocument.watcher.rect(this)
    return { x, y, left: x, top: y, width, height, right: x + width, bottom: y + height }
  }
  get offsetWidth() {
    return this.getBoundingClientRect().width
  }
  get offsetHeight() {
    return this.getBoundingClientRect().height
  }
  get clientWidth() {
    return this.offsetWidth
  }
  get clientHeight() {
    return this.offsetHeight
  }
  get offsetLeft() {
    return this.getBoundingClientRect().x
  }
  get offsetTop() {
    return this.getBoundingClientRect().y
  }
  /** The engine says how far it can roll, a browser how long all of it is. */
  get scrollHeight() {
    const r = this.ownerDocument.watcher.rect(this)
    return r[3] + r[5]
  }
  get scrollTop() {
    return this.rolled
  }
  set scrollTop(v: number) {
    const to = Math.max(0, Math.min(v, this.scrollHeight - this.clientHeight))
    if (Math.abs(to - this.rolled) < 0.01) return
    this.rolled = to
    this.ownerDocument.watcher.style(this, 'scroll')
    this.dispatchEvent({ type: 'scroll', bubbles: false } as Happening)
  }
  scrollIntoView() {
    const me = this.getBoundingClientRect()
    for (let q = this.parentElement; q; q = q.parentElement) {
      if (q.scrollHeight <= q.clientHeight + 1) continue
      const r = q.getBoundingClientRect()
      if (me.top < r.top) q.scrollTop += me.top - r.top
      else if (me.bottom > r.bottom) q.scrollTop += me.bottom - r.bottom
      return
    }
  }
  focus() {
    this.ownerDocument.focusOn(this)
  }
  blur() {
    if (this.ownerDocument.activeElement === this) this.ownerDocument.focusOn(null)
  }
  setPointerCapture(id: number) {
    this.ownerDocument.caught.set(id, this)
  }
  releasePointerCapture(id: number) {
    this.ownerDocument.caught.delete(id)
  }
  hasPointerCapture(id: number) {
    return this.ownerDocument.caught.get(id) === this
  }
}
