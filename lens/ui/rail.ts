/** The rail at the far left: every room of the project with its picture, those that are seldom needed behind "More". The same one for a page
    with a framework and one without. */
import { el } from './parts'
import { ROOM_SIGNS, type RoomSign } from './roomSigns'
import { drawn } from './signs'
import { onWindow, stacked } from './window'

export type RoomSay = {
  /** Its picture; without one, the picture that belongs to its id. */
  sign?: RoomSign
  /** How many things wait there. */
  count?: number
  /** Seldom needed: it stands behind "More". */
  more?: boolean
}
export type RailRoom = readonly [id: string, name: string, say?: RoomSay]
export type Rail = {
  project: string
  /** The sign of the project, a picture. Without one, its first letter. */
  mark?: string
  list: readonly RailRoom[]
  now: string
  go: (id: string) => void
  leave?: { name: string; go: () => void }
}
function place([id, name, say = {}]: RailRoom, on: boolean, go: () => void) {
  const sign = say.sign ?? (id in ROOM_SIGNS ? (id as RoomSign) : undefined),
    b = el('button', `lu-place${on ? ' is-on' : ''}`, '', [
      ...(sign ? [drawn(ROOM_SIGNS[sign], 24)] : [el('b', '', name[0])]),
      el('span', '', name),
      ...(say.count ? [el('em', '', String(say.count))] : []),
    ])
  b.type = 'button'
  if (on) b.setAttribute('aria-current', 'page')
  b.onclick = go
  return b
}
/** What is behind "More", as a sheet beside its button. */
function more(rooms: readonly RailRoom[], go: (id: string) => void) {
  let sheet: HTMLElement | null = null
  const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !sheet?.contains(e.target as Node)) shut()
    },
    shut = () => {
      sheet?.remove()
      sheet = null
      b.setAttribute('aria-expanded', 'false')
      for (const n of ['pointerdown', 'keydown', 'hashchange']) removeEventListener(n, away, true)
    },
    count = rooms.reduce((n, [, , say]) => n + (say?.count ?? 0), 0),
    b = place(['more', 'More', { count }], false, () => {
      if (sheet) return shut()
      const r = b.getBoundingClientRect()
      sheet = el(
        'div',
        'lu lu-more',
        '',
        rooms.map((q) => place(q, false, () => (shut(), go(q[0])))),
      )
      document.body.append(sheet)
      // beside its button, or above it when the rail lies below
      const [left, top] = stacked()
        ? [innerWidth - sheet.offsetWidth - 4, r.top - sheet.offsetHeight - 4]
        : [r.right + 4, Math.min(r.top, innerHeight - sheet.offsetHeight - 4)]
      sheet.style.left = `${left}px`
      sheet.style.top = `${Math.max(4, top)}px`
      b.setAttribute('aria-expanded', 'true')
      for (const n of ['pointerdown', 'keydown', 'hashchange']) addEventListener(n, away, true)
    })
  // its own press ends it too: the page must not have closed it just before
  b.addEventListener('pointerdown', (e) => e.stopPropagation(), true)
  b.setAttribute('aria-expanded', 'false')
  return { button: b, shut }
}
/** So wide is a room at least when the rail lies below. */
const WIDE = 62
/** Which rooms are seen, and which wait behind "More". Where one is stands always among the first. */
export function split(list: readonly RailRoom[], now: string, fit: number) {
  const first = list.filter(([id, , say]) => !say?.more || id === now),
    full = first.length + (first.length < list.length ? 1 : 0)
  if (full <= fit) return { seen: first, rest: list.filter((q) => !first.includes(q)) }
  const cut = first.slice(0, Math.max(1, fit - 1)),
    here = first.find(([id]) => id === now)
  if (here && !cut.includes(here)) cut[cut.length - 1] = here
  return { seen: cut, rest: list.filter((q) => !cut.includes(q)) }
}
/** Gives back the rail, and what ends it. */
export function rail({ project, mark, list, now, go, leave }: Rail) {
  const head = el('b', 'lu-mark', mark ? '' : project[0]),
    box = el('nav', 'lu lu-rail')
  let others: ReturnType<typeof more> | null = null,
    fits = -1
  head.dataset.luTip = project
  if (mark) {
    const picture = el('img')
    picture.src = mark
    picture.alt = project
    head.append(picture)
  }
  const fill = () => {
    const fit = stacked() ? Math.floor(innerWidth / WIDE) - (leave ? 1 : 0) : Infinity
    if (fit === fits) return
    fits = fit
    others?.shut()
    const { seen, rest } = split(list, now, fit)
    others = rest.length ? more(rest, go) : null
    box.replaceChildren(
      head,
      ...seen.map((q) => place(q, q[0] === now, () => q[0] !== now && go(q[0]))),
      ...(others ? [others.button] : []),
      ...(leave ? [el('i', 'lu-gap'), place(['leave', leave.name], false, leave.go)] : []),
    )
  }
  box.setAttribute('aria-label', 'Rooms')
  fill()
  addEventListener('resize', fill)
  const end = onWindow(fill)
  return {
    box,
    end: () => {
      others?.shut()
      removeEventListener('resize', fill)
      end()
    },
  }
}
