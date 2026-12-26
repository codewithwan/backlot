/** A few words next to the mouse, for anything with `data-lu-tip`. One for the whole page; call it once. */
import { el } from './parts'

const EDGE = 8,
  WAIT = 400
export function tips() {
  const tip = el('div', 'lu-tip')
  let timer = 0,
    from: HTMLElement | null = null
  tip.setAttribute('role', 'tooltip')
  const hide = () => {
      clearTimeout(timer)
      from = null
      tip.remove()
    },
    show = () => {
      if (!from?.isConnected) return
      tip.textContent = from.dataset.luTip ?? ''
      document.body.append(tip)
      const r = from.getBoundingClientRect(),
        t = tip.getBoundingClientRect(),
        x = r.left + r.width / 2 - t.width / 2,
        under = r.bottom + 6
      tip.style.left = `${Math.max(EDGE, Math.min(innerWidth - t.width - EDGE, x))}px`
      tip.style.top = `${under + t.height + EDGE > innerHeight ? r.top - t.height - 6 : under}px`
    },
    over = (e: PointerEvent) => {
      const at = (e.target as Element).closest?.<HTMLElement>('[data-lu-tip]') ?? null
      if (at === from) return
      hide()
      if (!at || e.pointerType === 'touch') return
      from = at
      timer = window.setTimeout(show, WAIT)
    }
  document.addEventListener('pointerover', over)
  document.addEventListener('pointerdown', hide)
  window.addEventListener('scroll', hide, true)
  return () => {
    hide()
    document.removeEventListener('pointerover', over)
    document.removeEventListener('pointerdown', hide)
    window.removeEventListener('scroll', hide, true)
  }
}
