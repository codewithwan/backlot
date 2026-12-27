/** Nobody knows how large the window is. Four ways to stand in it, the same in small.css: wide = everything beside each other; tight = the list
    comes as a drawer; stacked = the rail below, the inspector under the picture; low = a phone lying down, the inspector beside the picture. */
export const STACKED = '(max-width: 900px) and (min-height: 501px)'
export const LOW = '(max-height: 500px)'
export const TIGHT = '(max-width: 1100px), (max-height: 500px)'
/** Where a finger may be what presses: everything is 40 high at least. */
const FINGER = '(max-width: 900px), (max-height: 500px), (pointer: coarse)'
const is = (query: string) => matchMedia(query).matches
/** Rail below, picture, inspector under it. */
export const stacked = () => is(STACKED)
/** The list lies over the picture for as long as something is chosen from it. */
export const drawer = () => is(TIGHT)
export const fingers = () => is(FINGER)
/** Told whenever the window stands in another way than before. Gives back what ends it. */
export function onWindow(act: () => void) {
  const all = [STACKED, LOW, TIGHT, FINGER].map((q) => matchMedia(q))
  for (const m of all) m.addEventListener('change', act)
  return () => {
    for (const m of all) m.removeEventListener('change', act)
  }
}
/** Closes the drawer when something in it was chosen, on Escape, and on a press beside it. */
export function closes(app: HTMLElement, shut: () => void) {
  const open = () => drawer() && app.dataset.left === 'open',
    away = (e: Event) => {
      const at = e.target as Element
      if (open() && !at.closest?.('.lu-left, [data-lu-tip="List"]')) shut()
    },
    chosen = (e: Event) => {
      if (open() && (e.target as Element).closest?.('.lu-left .lu-item')) shut()
    },
    key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open()) shut()
    }
  document.addEventListener('pointerdown', away)
  app.addEventListener('click', chosen)
  document.addEventListener('keydown', key)
  return () => {
    document.removeEventListener('pointerdown', away)
    app.removeEventListener('click', chosen)
    document.removeEventListener('keydown', key)
  }
}
/** A row that may be longer than its place: it scrolls, and fades out at the side where there is more. */
export function strip(box: HTMLElement) {
  const look = () => {
      const { scrollLeft: x, clientWidth: w, scrollWidth: all } = box,
        more = [x > 2 && 'left', x + w < all - 2 && 'right'].filter(Boolean).join(' ')
      if (box.dataset.more !== more) box.dataset.more = more
    },
    turn = (e: WheelEvent) => {
      if (e.deltaX || !box.dataset.more) return
      box.scrollLeft += e.deltaY
      e.preventDefault()
    },
    size = new ResizeObserver(look),
    change = new MutationObserver(look)
  size.observe(box)
  change.observe(box, { childList: true, subtree: true, characterData: true })
  box.addEventListener('scroll', look, { passive: true })
  box.addEventListener('wheel', turn, { passive: false })
  look()
  return () => {
    size.disconnect()
    change.disconnect()
    box.removeEventListener('scroll', look)
    box.removeEventListener('wheel', turn)
  }
}
