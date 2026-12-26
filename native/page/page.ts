/** Keeps the boxes of the engine in step with the elements of the page. Works only on what has changed since the last picture. */
import { native } from '../engine'
import { type Box, contents, drop, newBox } from './boxes'
import { Cascade } from './cascade'
import type { Document } from './dom'
import type { Element } from './element'
import { type Look, look } from './look'
import { Play, Slide } from './motion'
import type { Watcher } from './node'
import { AT, turned } from './paint'
import type { Sheet } from './sheet'

type Moves = { play: Play | null; slide: Slide | null }
const ROOT = 1

export class Page implements Watcher {
  readonly cascade: Cascade
  private boxes = new Map<Element, Box>()
  private ids = new Map<number, Element>()
  /** Looks to work out again, contents to tell again, numbers to paint again. */
  private stale = new Set<Element>()
  private moved = new Set<Element>()
  private wet = new Set<Box>()
  private moves = new Map<Box, Moves>()
  /** Depend on the size of what is around them. */
  private loose = new Map<Element, string>()
  private hosts = new Map<Element, string>()
  private gone = false
  private scale = 1
  now = 0
  constructor(
    private doc: Document,
    sheet: Sheet,
  ) {
    this.cascade = new Cascade(sheet)
    doc.watcher = this
    this.stale.add(doc.documentElement)
  }
  private find = (el: Element) => this.boxes.get(el) ?? null

  look(el: Element, why?: string) {
    const svg = el.namespaceURI.endsWith('svg')
    if (svg && why) this.moved.add(this.drawing(el))
    if (why && !this.cascade.attrs.has(why)) return
    this.stale.add(el)
    if (el.parentElement) this.neighbours(el.parentElement)
  }
  private drawing(el: Element) {
    let q = el
    while (q.localName !== 'svg' && q.parentElement) q = q.parentElement
    return q
  }
  private neighbours(el: Element) {
    for (const c of el.children) if (this.cascade.has(c, this.cascade.neighbours)) this.stale.add(c)
  }
  tree(el: Element) {
    this.gone = true
    this.moved.add(el)
    if (this.cascade.has(el, this.cascade.neighbours)) this.stale.add(el)
    this.neighbours(el)
  }
  style(el: Element, line: string) {
    const b = this.boxes.get(el)
    if (!b) return
    if (line === 'scroll') return native.ui.scroll(b.id, 0, el.scrollTop)
    const v = el.own.get(line)
    if (v === undefined || (line !== 'transform' && line !== 'opacity')) return void this.stale.add(el)
    // these two change in every picture and nobody else depends on them
    b.look.words[line] = v
    if (line === 'opacity') b.look.paint[AT.pivot + 2] = +v
    else b.look.paint.set(turned(v, b.look.rule), AT.matrix)
    this.wet.add(b)
  }
  rect(el: Element) {
    this.settle()
    const b = this.boxes.get(el)
    return b ? native.ui.rect(b.id) : [0, 0, 0, 0, 0, 0]
  }
  /** The element under a point of the window. */
  at(x: number, y: number): Element {
    return this.ids.get(native.ui.hit(x, y)) ?? this.doc.body
  }
  /** Whether what is in it can be rolled up and down. */
  rolls(el: Element) {
    return /auto|scroll/.test(this.boxes.get(el)?.look.words.overflow ?? '')
  }
  /** The mouse came over it or left it. */
  touched(el: Element) {
    if (this.cascade.has(el, this.cascade.hover)) this.stale.add(el)
  }

  private around(el: Element) {
    const up = el.parentElement && this.boxes.get(el.parentElement)
    if (!up) return this.cascade.room
    const [, , w, h] = native.ui.rect(up.id),
      p = up.look.paint
    const pad = (s: string) => parseFloat(up.look.words['padding-' + s] ?? '0') || 0
    return {
      w: w ? w - p[AT.edges + 1] - p[AT.edges + 3] - pad('left') - pad('right') : this.cascade.room.w,
      h: h ? h - p[AT.edges] - p[AT.edges + 2] - pad('top') - pad('bottom') : this.cascade.room.h,
    }
  }
  private made(el: Element, of: string, up: Look | null): Look | null {
    const q = this.cascade.words(el, of, up)
    if (of && q.words.content === undefined) return null
    const { room } = this.cascade
    return look(
      q,
      up,
      room,
      /\((?:[^()]|\([^()]*\))*%/.test(Object.values(q.words).join()) ? this.around(el) : room,
    )
  }
  private put(b: Box, l: Look) {
    const was = b.look
    b.look = l
    this.move(b, was, l)
    this.wet.add(b)
  }
  private move(b: Box, was: Look, l: Look) {
    const name = l.words.animation && l.words.animation !== 'none' ? l.words.animation : '',
      slides = l.words.transition && l.words.transition !== 'none' ? l.words.transition : ''
    let m = this.moves.get(b)
    if (!name && !slides) return void (m && this.moves.delete(b))
    if (!m) this.moves.set(b, (m = { play: null, slide: null }))
    if (name) {
      if (m.play?.said !== name) m.play = new Play(name, this.now)
      m.play.set(this.cascade.frames(m.play.name), l)
    } else m.play = null
    if (slides && was !== l)
      (m.slide ??= new Slide()).note(slides, b.shown, l.paint, was.words, l.words, this.now)
  }
  private restyle(el: Element, up: Look | null) {
    const l = this.made(el, '', up)!
    let b = this.boxes.get(el)
    if (b) this.put(b, l)
    else {
      b = newBox(el, l)
      this.boxes.set(el, b)
      this.ids.set(b.id, el)
      this.put(b, l)
    }
    if (l.loose) this.loose.set(el, '')
    else this.loose.delete(el)
    if (this.cascade.has(el, this.cascade.hosts)) this.hosts.set(el, this.inside(el))
    else this.hosts.delete(el)
    for (const of of ['before', 'after'] as const) {
      const q = this.made(el, of, l)
      if (!q) b[of] = null
      else {
        if (b[of]) this.put(b[of], q)
        else this.put((b[of] = newBox(null, q)), q)
        native.ui.style(b[of].id, q.place)
      }
    }
    this.moved.add(el)
    this.stale.delete(el)
    if (el.localName !== 'svg') for (const c of el.children) this.restyle(c, l)
  }
  /** What a host may ask about: the classes of everything in it. */
  private inside(el: Element) {
    return el
      .all()
      .map((c) => c.className)
      .join()
  }
  private styles() {
    for (const [el, was] of this.hosts)
      if (!el.isConnected) this.hosts.delete(el)
      else if (this.inside(el) !== was) this.stale.add(el)
    for (let round = 0; this.stale.size && round < 4; round++) {
      const all = [...this.stale]
      this.stale.clear()
      for (const el of all) {
        if (!el.isConnected || all.some((q) => q !== el && q.contains(el))) continue
        const up = el.parentElement ? this.boxes.get(el.parentElement) : null
        if (!el.parentElement || up) this.restyle(el, up?.look ?? null)
      }
    }
  }
  private sweep() {
    this.gone = false
    for (const [el, b] of this.boxes)
      if (!el.isConnected) {
        drop(b)
        this.boxes.delete(el)
        this.ids.delete(b.id)
        this.moves.delete(b)
        this.loose.delete(el)
        this.wet.delete(b)
      }
  }
  private fill() {
    // words in a line belong to the box that holds the line
    for (const el of this.moved)
      for (let q: Element | null = el; q && this.boxes.get(q)?.look.flow === 'inline'; q = q.parentElement)
        if (q.parentElement) this.moved.add(q.parentElement)
    for (const el of this.moved) {
      const b = this.boxes.get(el)
      if (b && el.isConnected) contents(b, this.find)
    }
    this.moved.clear()
  }
  /** Brings places up to date, for anybody who asks where something is. */
  settle() {
    const { w, h } = this.cascade.room
    for (let i = 0; i < 3; i++) {
      if (this.stale.size || this.moved.size || this.hosts.size) this.styles()
      if (this.gone) this.sweep()
      if (this.moved.size) this.fill()
      native.ui.arrange(w, h, this.scale)
      for (const [el, was] of this.loose) {
        const q = this.around(el),
          is = `${Math.round(q.w)} ${Math.round(q.h)}`
        if (is === was) continue
        this.stale.add(el)
        this.loose.set(el, is)
      }
      const again = [...this.stale]
      if (!again.length) return
      this.styles()
      for (const el of again) {
        const q = this.around(el)
        if (this.loose.has(el)) this.loose.set(el, `${Math.round(q.w)} ${Math.round(q.h)}`)
      }
    }
  }
  private paint() {
    for (const [b, m] of this.moves) {
      const to = b.look.paint.slice()
      let busy = false
      if (m.play) {
        if (!m.play.put(this.now, to) || m.play.over(this.now)) m.play.done = true
        busy = !m.play.done || this.wet.has(b)
      }
      if (m.slide) {
        const wide = m.slide.wide(this.now),
          on = m.slide.put(this.now, to)
        if (wide !== null)
          native.ui.style(
            b.id,
            (b.sent = b.look.place.replace(/(^|;)width:[^;]*/, `$1width:${wide}${m.slide.unit}`)),
          )
        busy ||= on || m.slide.busy
        m.slide.busy = on
      }
      if (!busy && !this.wet.has(b)) continue
      b.shown = to
      native.ui.paint(b.id, to)
      this.wet.delete(b)
    }
    for (const b of this.wet) native.ui.paint(b.id, (b.shown = b.look.paint))
    this.wet.clear()
  }
  /** How bright it is painted, 1 = as made. */
  bright(el: Element) {
    return this.boxes.get(el)?.look.paint[AT.state + 2] ?? 1
  }
  /** Whether somebody could see it: not hidden, not see-through. */
  shown(el: Element) {
    const p = this.boxes.get(el)?.look.paint
    return !p || (p[AT.state] > 0.01 && p[AT.state + 2] > 0.01)
  }
  size(w: number, h: number, scale: number, touch: boolean) {
    this.scale = scale
    const { room } = this.cascade
    if (room.w !== w || room.h !== h || room.touch !== touch) {
      this.cascade.resize({ w, h, touch })
      this.stale.add(this.doc.documentElement)
    }
  }
  /** Before every picture. Gives back the windows into other worlds, from the back to the front. */
  update(now: number): Element[] {
    this.now = now
    const { w, h } = this.cascade.room
    this.settle()
    this.paint()
    const top = this.boxes.get(this.doc.documentElement)!
    if (!this.rooted) {
      this.rooted = true
      native.ui.style(ROOT, 'display:block;width:100%;height:100%')
      native.ui.kids(ROOT, [top.id])
    }
    native.ui.arrange(w, h, this.scale)
    return native.ui.build().map((id) => this.ids.get(id)!)
  }
  private rooted = false
}
