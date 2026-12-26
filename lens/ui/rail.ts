/** The rail at the far left: every room of the project with its picture, those that are seldom needed behind "More". The same one for a page
    with a framework and one without. */
import { el } from './parts'
import { ROOM_SIGNS, type RoomSign } from './roomSigns'
import { drawn } from './signs'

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
    b = place(['more', 'More'], false, () => {
      if (sheet) return shut()
      const r = b.getBoundingClientRect()
      sheet = el(
        'div',
        'lu lu-more',
        '',
        rooms.map((q) => place(q, false, () => (shut(), go(q[0])))),
      )
      sheet.style.left = `${r.right + 4}px`
      document.body.append(sheet)
      sheet.style.top = `${Math.max(4, Math.min(r.top, innerHeight - sheet.offsetHeight - 4))}px`
      b.setAttribute('aria-expanded', 'true')
      for (const n of ['pointerdown', 'keydown', 'hashchange']) addEventListener(n, away, true)
    })
  // its own press ends it too: the page must not have closed it just before
  b.addEventListener('pointerdown', (e) => e.stopPropagation(), true)
  b.setAttribute('aria-expanded', 'false')
  return { button: b, shut }
}
/** Gives back the rail, and what ends it. */
export function rail({ project, mark, list, now, go, leave }: Rail) {
  const seen = list.filter(([id, , say]) => !say?.more || id === now),
    rest = list.filter((q) => !seen.includes(q)),
    head = el('b', 'lu-mark', mark ? '' : project[0]),
    others = rest.length ? more(rest, go) : null
  head.dataset.luTip = project
  if (mark) {
    const picture = el('img')
    picture.src = mark
    picture.alt = project
    head.append(picture)
  }
  const box = el('nav', 'lu lu-rail', '', [
    head,
    ...seen.map((q) => place(q, q[0] === now, () => q[0] !== now && go(q[0]))),
    ...(others ? [others.button] : []),
    ...(leave ? [el('i', 'lu-gap'), place(['leave', leave.name], false, leave.go)] : []),
  ])
  box.setAttribute('aria-label', 'Rooms')
  return { box, end: () => others?.shut() }
}
