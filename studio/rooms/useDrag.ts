/** Taking a card and putting it down in another column: at once with a mouse, after holding it for a moment with a finger, so that a finger can
    still scroll. Columns carry `data-col`, cards `data-card`; a tab with `data-col` takes a card as well. */
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import type { Column } from '../plan'

const HOLD = 260,
  FAR = 6,
  EDGE = 44
export type Over = { id: string; to: Column | null; before?: string }
/** What lies under the finger: a column, and the card it would stand in front of. */
function under(id: string, x: number, y: number): Over {
  const col = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-col]')
  if (!col) return { id, to: null }
  const below = [...col.querySelectorAll<HTMLElement>('[data-card]')].find((c) => {
    const r = c.getBoundingClientRect()
    return c.dataset.card !== id && r.top + r.height / 2 > y
  })
  return { id, to: col.dataset.col as Column, before: below?.dataset.card }
}
/** Near an edge whatever scrolls there goes on. */
function push(x: number, y: number) {
  for (let e = document.elementFromPoint(x, y); e; e = e.parentElement) {
    const r = e.getBoundingClientRect(),
      by = (at: number, from: number, to: number) => (at < from + EDGE ? -9 : at > to - EDGE ? 9 : 0)
    if (e.scrollWidth > e.clientWidth + 2) e.scrollLeft += by(x, r.left, r.right)
    if (e.scrollHeight > e.clientHeight + 2) e.scrollTop += by(y, r.top, r.bottom)
  }
}
function carry(card: HTMLElement, start: { x: number; y: number }) {
  const r = card.getBoundingClientRect(),
    ghost = card.cloneNode(true) as HTMLElement
  ghost.removeAttribute('data-card')
  ghost.classList.add('is-ghost', 'lu')
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` })
  document.body.append(ghost)
  return {
    to: (x: number, y: number) =>
      void (ghost.style.transform = `translate(${x - start.x}px, ${y - start.y}px) rotate(1deg)`),
    end: () => ghost.remove(),
  }
}
export function useDrag(drop: (id: string, to: Column, before?: string) => void) {
  const [over, set] = useState<Over | null>(null),
    told = useRef(drop),
    end = useRef(() => {})
  told.current = drop
  useEffect(() => () => end.current(), [])
  const take = (e: PointerEvent<HTMLElement>, id: string) => {
    if (e.button || (e.target as Element).closest('[aria-haspopup]')) return
    const card = e.currentTarget,
      start = { x: e.clientX, y: e.clientY },
      now = { ...start },
      finger = e.pointerType !== 'mouse'
    let held: ReturnType<typeof carry> | null = null,
      last: Over = { id, to: null },
      scroll = 0
    const show = () => {
        const next = under(id, now.x, now.y)
        if (next.to !== last.to || next.before !== last.before) set((last = next))
      },
      begin = () => {
        held = carry(card, start)
        held.to(now.x, now.y)
        set(last)
        show()
        scroll = window.setInterval(() => (push(now.x, now.y), show()), 16)
      },
      wait = finger ? window.setTimeout(begin, HOLD) : 0,
      move = (q: globalThis.PointerEvent) => {
        now.x = q.clientX
        now.y = q.clientY
        const far = Math.hypot(now.x - start.x, now.y - start.y) > FAR
        if (held) held.to(now.x, now.y)
        else if (far && finger) stop()
        else if (far) begin()
      },
      // without this the page scrolls away under the card
      stay = (q: Event) => held && q.preventDefault(),
      // the press that ends it is not meant for the card
      quiet = (q: Event) => {
        q.stopPropagation()
        q.preventDefault()
      },
      stop = (q?: Event) => {
        const { to, before } = last,
          was = held
        clearTimeout(wait)
        clearInterval(scroll)
        held?.end()
        held = null
        for (const [n, f] of heard) window.removeEventListener(n, f as EventListener)
        end.current = () => {}
        if (!was) return
        set(null)
        window.addEventListener('click', quiet, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', quiet, true), 0)
        if (q?.type === 'pointerup' && to) told.current(id, to, before)
      },
      escape = (q: KeyboardEvent) => q.key === 'Escape' && stop(),
      heard = [
        ['pointermove', move],
        ['pointerup', stop],
        ['pointercancel', stop],
        ['touchmove', stay],
        ['contextmenu', stay],
        ['keydown', escape],
      ] as const
    end.current = stop
    for (const [n, f] of heard) window.addEventListener(n, f as EventListener, { passive: false })
  }
  return { over, take }
}
