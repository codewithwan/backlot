/** Under the picture: every frame of the film, and its motion as one line that can be dragged through. */
import type { Film } from '../run'
import { button, el } from '../ui/parts'
import { shareOf, slide } from '../ui/slider'
import { drawCurve } from './curve'

export type Timeline = ReturnType<typeof timeline>
/** The frame nearest to a moment. */
export const nearest = (f: Film, t: number) =>
  f.frames.reduce((b, q, i) => (Math.abs(q.t - t) < Math.abs(f.frames[b].t - t) ? i : b), 0)
export function timeline(show: (i: number) => void) {
  const strip = el('div', 'lens-strip'),
    curve = el('canvas'),
    here = el('i'),
    line = el('div', 'lens-curve', '', [curve, here]),
    box = el('div', 'lu lens-time', '', [strip, line])
  let film: Film | null = null,
    at = -1
  const range = () => ({ v: at, min: 0, max: (film?.frames.length ?? 1) - 1, step: 1, on: show })
  line.tabIndex = 0
  line.setAttribute('role', 'slider')
  line.setAttribute('aria-label', 'Frame')
  slide(line, range)
  return {
    box,
    put(f: Film) {
      film = f
      strip.replaceChildren(
        ...f.frames.map(({ picture, t }, i) => {
          const b = button('', () => show(at === i ? -1 : i))
          b.className = 'lu-btn lens-frame'
          b.setAttribute('aria-label', `${t.toFixed(2)} s`)
          b.append(picture, el('small', '', t.toFixed(2)))
          return b
        }),
      )
      drawCurve(curve, f)
    },
    /** Which frame stands in the view, -1 = it runs. */
    at(i: number) {
      at = i
      ;[...strip.children].forEach((c, k) => c.classList.toggle('is-on', k === i))
      strip.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      here.style.display = i < 0 ? 'none' : ''
      here.style.left = `${shareOf(range()) * 100}%`
      line.setAttribute('aria-valuenow', String(i))
    },
    redraw: () => film && drawCurve(curve, film),
  }
}
