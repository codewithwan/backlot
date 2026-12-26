/** A slider without the browser's own: drag it, press on it, or use the arrow keys. `slide` is all of its behaviour, for any element. */
import { el } from './parts'

export type Range = {
  v: number
  min?: number
  max?: number
  step?: number
  on: (v: number) => void
  /** The hand has let go. */
  done?: () => void
}
const KEYS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 10,
  PageDown: -10,
  Home: -Infinity,
  End: Infinity,
}
const KNOB = 6
/** The nearest step inside the range, without the crumbs of adding fractions. */
export const snap = (v: number, min: number, max: number, step: number) =>
  Math.min(max, Math.max(min, +(min + Math.round((v - min) / step) * step).toFixed(5)))
export const shareOf = ({ v, min = 0, max = 1 }: Range) =>
  (Math.min(max, Math.max(min, v)) - min) / (max - min)

/** Listens on `box`; `now` says each time what the slider stands at. Gives back what ends it. */
export function slide(box: HTMLElement, now: () => Range) {
  let held: { x: number; live: boolean } | null = null
  const put = (to: number) => {
      const { v, min = 0, max = 1, step = 0.05, on } = now(),
        n = snap(to, min, max, step)
      if (n !== v) on(n)
    },
    at = (x: number) => {
      const { min = 0, max = 1 } = now(),
        r = box.getBoundingClientRect()
      put(min + ((x - r.left - KNOB) / (r.width - 2 * KNOB)) * (max - min))
    },
    down = (e: PointerEvent) => {
      // a finger may be on its way to scroll the page: it counts once it goes sideways
      held = { x: e.clientX, live: e.pointerType !== 'touch' }
      box.setPointerCapture(e.pointerId)
      if (held.live) at(e.clientX)
    },
    move = (e: PointerEvent) => {
      if (!held) return
      held.live ||= Math.abs(e.clientX - held.x) > 4
      if (held.live) at(e.clientX)
    },
    up = (e: PointerEvent) => {
      if (!held) return
      held = null
      if (e.type === 'pointerup') at(e.clientX)
      now().done?.()
    },
    key = (e: KeyboardEvent) => {
      const k = KEYS[e.key],
        { v, min = 0, max = 1, step = 0.05, done } = now()
      if (!k) return
      e.preventDefault()
      e.stopPropagation()
      put(Math.min(max, Math.max(min, v + k * step * (e.shiftKey ? 10 : 1))))
      done?.()
    }
  box.addEventListener('pointerdown', down)
  box.addEventListener('pointermove', move)
  box.addEventListener('pointerup', up)
  box.addEventListener('pointercancel', up)
  box.addEventListener('keydown', key)
  return () => {
    box.removeEventListener('pointerdown', down)
    box.removeEventListener('pointermove', move)
    box.removeEventListener('pointerup', up)
    box.removeEventListener('pointercancel', up)
    box.removeEventListener('keydown', key)
  }
}
/** A slider with its name and its number, ready to stand in a group. */
export function slider(name: string, r: Range & { says?: (v: number) => string }) {
  const box = el('div', 'lu-slider', '', [el('i')]),
    out = el('output'),
    show = () => {
      box.style.setProperty('--k', String(shareOf(r)))
      box.setAttribute('aria-valuenow', String(r.v))
      out.textContent = (r.says ?? String)(r.v)
    }
  box.tabIndex = 0
  for (const [k, v] of Object.entries({
    role: 'slider',
    'aria-label': name,
    'aria-valuemin': r.min ?? 0,
    'aria-valuemax': r.max ?? 1,
  }))
    box.setAttribute(k, String(v))
  slide(box, () => ({
    ...r,
    on: (v) => {
      r.v = v
      show()
      r.on(v)
    },
  }))
  show()
  return el('div', 'lu-row', '', [el('span', '', name), box, out])
}
