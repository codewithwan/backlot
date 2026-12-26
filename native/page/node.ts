/** The two kinds of things in a page: elements, and the words between them. */
import type { Document } from './dom'
import type { Element } from './element'
import { Ears } from './events'

/** Told when something changed that can be seen. */
export type Watcher = {
  /** Its own look may be another one now, because of this attribute. */ look: (
    el: Element,
    why?: string,
  ) => void
  /** What is in it changed. */ tree: (el: Element) => void
  /** Only this line of its own style did, which happens in every picture. */ style: (
    el: Element,
    line: string,
  ) => void
  /** Where it stands: x, y, width, height, and how much there is to scroll. */ rect: (
    el: Element,
  ) => number[]
}
export class Node extends Ears {
  static ELEMENT_NODE = 1
  static TEXT_NODE = 3
  nodeType = 1
  nodeName = ''
  parentNode: Element | null = null
  childNodes: Node[] = []
  constructor(public ownerDocument: Document) {
    super()
  }
  get parentElement() {
    return this.parentNode
  }
  get above(): Ears | null {
    return (
      this.parentNode ?? ((this as Node) === this.ownerDocument.documentElement ? this.ownerDocument : null)
    )
  }
  get firstChild(): Node | null {
    return this.childNodes[0] ?? null
  }
  get lastChild(): Node | null {
    return this.childNodes.at(-1) ?? null
  }
  private next(by: number): Node | null {
    const all = this.parentNode?.childNodes
    return all?.[all.indexOf(this) + by] ?? null
  }
  get nextSibling(): Node | null {
    return this.next(1)
  }
  get previousSibling(): Node | null {
    return this.next(-1)
  }
  get isConnected(): boolean {
    let q: Node | null = this
    while (q.parentNode) q = q.parentNode
    return q === this.ownerDocument.documentElement
  }
  get nodeValue(): string | null {
    return null
  }
  set nodeValue(_: string | null) {}
  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join('')
  }
  set textContent(_: string) {}
  contains(q: Node | null) {
    for (; q; q = q.parentNode) if (q === this) return true
    return false
  }
  getRootNode() {
    return this.ownerDocument
  }
}
export class Text extends Node {
  nodeName = '#text'
  constructor(
    doc: Document,
    private words: string,
  ) {
    super(doc)
    this.nodeType = 3
  }
  get nodeValue() {
    return this.words
  }
  set nodeValue(v: string) {
    if (this.words === v) return
    this.words = v
    if (this.parentNode) this.ownerDocument.watcher.tree(this.parentNode)
  }
  get data() {
    return this.words
  }
  set data(v: string) {
    this.nodeValue = v
  }
  get textContent() {
    return this.words
  }
  set textContent(v: string) {
    this.nodeValue = v
  }
}
