/** What fingers, mouse and keyboard do to a page. */
import type { Document, Field } from './dom'
import type { Element } from './element'
import type { Page } from './page'

const LETTERS: Record<string, string> = {
  Space: ' ',
  Enter: 'Enter',
  Escape: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
}
const FIELDS = ['input', 'textarea'],
  STOPS = ['button', ...FIELDS]

export class Hands {
  /** Elements under the mouse, the innermost first. */
  private over: Element[] = []
  private pressed = new Map<number, Element>()
  private held = new Set<string>()
  constructor(
    private doc: Document,
    private page: Page,
  ) {}
  private line(el: Element | null) {
    const out: Element[] = []
    for (let q = el; q; q = q.parentElement) out.push(q)
    return out
  }
  private kind(id: number, touch: boolean) {
    return {
      pointerId: touch ? id + 2 : 1,
      pointerType: touch ? 'touch' : 'mouse',
      isPrimary: id === 0,
      button: touch ? 0 : id === 2 ? 2 : id,
      ...this.keys(),
    }
  }
  private keys() {
    const on = (k: string) => this.held.has(k + 'Left') || this.held.has(k + 'Right')
    return { shiftKey: on('Shift'), ctrlKey: on('Control'), altKey: on('Alt'), metaKey: on('Super') }
  }
  private hover(to: Element | null, more: object) {
    const next = this.line(to),
      from = this.over[0] ?? null
    if (from === to) return
    this.over = next
    from?.dispatchEvent({ type: 'pointerout', bubbles: true, relatedTarget: to, ...more })
    to?.dispatchEvent({ type: 'pointerover', bubbles: true, relatedTarget: from, ...more })
    for (const el of this.line(from)) if (!next.includes(el)) this.mark(el, 'hover', false)
    for (const el of next) this.mark(el, 'hover', true)
  }
  private mark(el: Element, what: 'hover' | 'active', on: boolean) {
    if (el.held[what] === on) return
    el.held[what] = on
    this.page.touched(el)
  }
  /** 0 = down, 1 = moves, 2 = up. */
  point(kind: number, id: number, touch: boolean, x: number, y: number) {
    const { doc } = this,
      spot = { clientX: x, clientY: y, pageX: x, pageY: y, buttons: kind === 2 ? 0 : 1, detail: 1 },
      more = { ...this.kind(id, touch), ...spot },
      own = more.pointerId,
      under = this.page.at(x, y),
      to = doc.caught.get(own) ?? under
    if (!touch || kind !== 2) this.hover(under, more)
    doc.byKeys = false
    if (kind === 0) {
      this.pressed.set(own, under)
      for (const el of this.line(under)) this.mark(el, 'active', true)
      const go = to.dispatchEvent({ type: 'pointerdown', bubbles: true, ...more })
      if (go) doc.focusOn(this.line(under).find((el) => STOPS.includes(el.localName) && !el.disabled) ?? null)
      return
    }
    if (kind === 1) return void to.dispatchEvent({ type: 'pointermove', bubbles: true, ...more })
    to.dispatchEvent({ type: 'pointerup', bubbles: true, ...more })
    doc.caught.delete(own)
    const from = this.pressed.get(own) ?? null
    this.pressed.delete(own)
    for (const el of this.line(from)) this.mark(el, 'active', false)
    if (touch) this.hover(null, more)
    const both = this.line(from).find((el) => el.contains(under))
    if (both && more.button === 0) this.click(both, more)
    else if (both && more.button === 2) both.dispatchEvent({ type: 'contextmenu', bubbles: true, ...more })
  }
  private click(el: Element, more: object = {}) {
    if (this.line(el).some((q) => q.localName === 'button' && q.disabled)) return
    el.dispatchEvent({ type: 'click', bubbles: true, button: 0, detail: 1, ...more })
  }
  wheel(by: number) {
    const el = this.over[0] ?? this.doc.body
    if (
      !el.dispatchEvent({ type: 'wheel', bubbles: true, deltaY: by, deltaX: 0, deltaMode: 0, ...this.keys() })
    )
      return
    const box = this.line(el).find((q) => q.scrollHeight > q.clientHeight + 1 && this.page.rolls(q))
    if (box) box.scrollTop += by
  }
  key(code: string, down: boolean, repeat: boolean) {
    if (down) this.held.add(code)
    else this.held.delete(code)
    this.doc.byKeys = true
    const to = this.doc.activeElement ?? this.doc.body,
      key = LETTERS[code] ?? (/^Key[A-Z]$/.test(code) ? code[3].toLowerCase() : code.replace(/^Digit/, '')),
      go = to.dispatchEvent({
        type: down ? 'keydown' : 'keyup',
        bubbles: true,
        code,
        key,
        repeat,
        ...this.keys(),
      })
    if (!go || !down) return
    if (code === 'Tab') this.next(this.held.has('ShiftLeft') ? -1 : 1)
    else if (FIELDS.includes(to.localName)) this.edit(to as Field, code)
    else if ((code === 'Enter' || code === 'Space') && to.localName === 'button' && !repeat) this.click(to)
  }
  private next(by: number) {
    const all = this.doc.documentElement
      .all()
      .filter((e) => STOPS.includes(e.localName) && !e.disabled && e.offsetWidth > 0)
    if (!all.length) return
    const at = all.indexOf(this.doc.activeElement!)
    this.doc.focusOn(all[(at + by + all.length) % all.length])
  }
  private edit(el: Field, code: string) {
    if (code === 'Backspace') this.write(el, el.value.slice(0, -1))
    else if (code === 'Enter' && el.localName === 'textarea') this.write(el, el.value + '\n')
  }
  private write(el: Field, text: string) {
    if (el.disabled || el.hasAttribute('readonly')) return
    el.typed(text)
    el.dispatchEvent({ type: 'input', bubbles: true })
  }
  text(t: string) {
    const el = this.doc.activeElement
    if (el && FIELDS.includes(el.localName)) this.write(el as Field, (el as Field).value + t)
  }
  /** The window is no longer in front: nothing is held any more. */
  drop() {
    this.held.clear()
    for (const el of this.pressed.values()) for (const q of this.line(el)) this.mark(q, 'active', false)
    this.pressed.clear()
    this.doc.caught.clear()
    this.hover(null, {})
  }
}
