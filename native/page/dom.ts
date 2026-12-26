/** As much of a page as React needs: a tree of elements with names, attributes and listeners. What it looks like is somebody else's work. */
import { Element } from './element'
import { Ears, type Happening, win } from './events'
import { Text, type Watcher } from './node'
import { Sketch } from './sketch'

/** A field to write in. React watches `value` on the class, so typing goes past it. */
export class Field extends Element {
  /** The end of the words is where one types. React asks for this with every key. */
  selectionStart = 0
  selectionEnd = 0
  private text = ''
  type = 'text'
  defaultValue = ''
  get value() {
    return this.text
  }
  set value(v: string) {
    this.typed(String(v))
  }
  typed(v: string) {
    if (v === this.text) return
    this.text = v
    this.ownerDocument.watcher.tree(this)
  }
  select() {}
}
/** Something to draw on. */
export class Canvas extends Element {
  sketch: Sketch | null = null
  private w = 300
  private h = 150
  getContext(): Sketch {
    if (!this.sketch) {
      this.sketch = new Sketch(this)
      this.sketch.size(this.w, this.h)
      this.ownerDocument.watcher.tree(this)
    }
    return this.sketch
  }
  get width() {
    return this.w
  }
  set width(v: number) {
    this.w = +v
    this.sketch?.size(this.w, this.h)
  }
  get height() {
    return this.h
  }
  set height(v: number) {
    this.h = +v
    this.sketch?.size(this.w, this.h)
  }
  setAttribute(k: string, v: unknown) {
    if (k === 'width' || k === 'height') this[k] = Number(v)
    super.setAttribute(k, v)
  }
}
export class Document extends Ears {
  nodeType = 9
  nodeName = '#document'
  hidden = false
  /** The page fills this in: only the engine knows what lies where. */
  elementFromPoint: (x: number, y: number) => Element | null = () => null
  visibilityState = 'visible'
  readyState = 'complete'
  /** React looks for this to know that typing is told, and otherwise falls back on ways of old browsers that nobody has. */
  oninput = null
  fullscreenElement: Element | null = null
  defaultView = globalThis
  watcher: Watcher = { look() {}, tree() {}, style() {}, rect: () => [0, 0, 0, 0, 0, 0] }
  documentElement: Element
  body: Element
  activeElement: Element | null = null
  /** The last thing used was the keyboard. */ byKeys = false
  /** Fingers that belong to one element until they are lifted. */ caught = new Map<number, Element>()
  constructor() {
    super()
    this.documentElement = new Element(this, 'html')
    this.documentElement.appendChild(new Element(this, 'head'))
    this.body = this.documentElement.appendChild(new Element(this, 'body'))
    this.documentElement.parentNode = null
  }
  get above(): Ears | null {
    return win
  }
  hasFocus() {
    return !this.hidden
  }
  createElement(name: string) {
    if (name === 'canvas') return new Canvas(this, name)
    return name === 'input' || name === 'textarea' ? new Field(this, name) : new Element(this, name)
  }
  createElementNS(space: string, name: string) {
    return new Element(this, name, space)
  }
  createTextNode(words: string) {
    return new Text(this, String(words))
  }
  createComment() {
    return new Text(this, '')
  }
  getElementById(id: string) {
    return this.documentElement.all().find((e) => e.id === id) ?? null
  }
  querySelector(s: string) {
    return this.documentElement.querySelector(s)
  }
  querySelectorAll(s: string) {
    return this.documentElement.querySelectorAll(s)
  }
  focusOn(el: Element | null) {
    const old = this.activeElement
    if (old === el) return
    this.activeElement = el
    if (old) {
      old.dispatchEvent({ type: 'blur', bubbles: false } as Happening)
      old.dispatchEvent({ type: 'focusout', bubbles: true } as Happening)
      this.watcher.look(old)
    }
    if (!el) return
    el.dispatchEvent({ type: 'focus', bubbles: false } as Happening)
    el.dispatchEvent({ type: 'focusin', bubbles: true } as Happening)
    this.watcher.look(el)
  }
}
