/** The rest of what our menus expect to find around them: a window, a page, a place to keep things. Has to come before React. */
import './ground'
import './sound'
import { native } from './engine'
import { Canvas, Document, Field } from './page/dom'
import { Element } from './page/element'
import { win } from './page/events'
import { Node, Text } from './page/node'
import { holds } from './page/match'

export const doc = new Document()
const screenNow = { w: 1280, h: 800, touch: false, scale: 1 }
export const room = screenNow
const put = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
const live = (name: string, get: () => unknown) =>
  Object.defineProperty(globalThis, name, { get, configurable: true })

put('window', globalThis)
put('self', globalThis)
put('document', doc)
for (const f of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const)
  put(f, win[f].bind(win))
live('innerWidth', () => screenNow.w)
live('innerHeight', () => screenNow.h)
live('devicePixelRatio', () => screenNow.scale)
put('navigator', {
  language: native.language,
  languages: [native.language],
  userAgent: 'Backlot',
  platform: native.system,
  maxTouchPoints: 0,
})
Object.defineProperty(doc, 'fullscreenElement', {
  get: () => (native.screen.full() ? doc.documentElement : null),
})
Object.assign(doc.documentElement, { requestFullscreen: async () => void native.screen.full(true) })
Object.assign(doc, { exitFullscreen: async () => void native.screen.full(false) })
put('screen', { orientation: { type: 'landscape-primary' }, width: 1280, height: 800 })
put('location', { hash: '', href: '', pathname: '/', search: '', reload: native.quit })
put('history', { replaceState() {}, pushState() {} })
put('matchMedia', (q: string) => ({
  matches: holds(q, screenNow),
  addEventListener() {},
  removeEventListener() {},
}))
put('localStorage', {
  getItem: (k: string) => native.read(k),
  setItem: (k: string, v: string) => native.write(k, v),
  removeItem: (k: string) => native.write(k, ''),
})
// React asks whether something is one of these
Object.assign(globalThis, {
  Node,
  Text,
  Element,
  HTMLElement: Element,
  HTMLInputElement: Field,
  HTMLTextAreaElement: Field,
  HTMLCanvasElement: Canvas,
  HTMLIFrameElement: class {},
  SVGElement: class {},
  getComputedStyle: (e: Element) => e.style,
  getSelection: () => null,
})
