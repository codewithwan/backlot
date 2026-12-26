/** The room around everything, as plain elements: rooms, pages, list, picture, inspector and the line at the bottom. */
import { keep, kept } from './keep'
import { button, chips, el } from './parts'
import { tips } from './tip'

type Choice = { now: string; list: readonly (readonly [string, string])[]; go: (id: string) => void }
export type Top = {
  project: string
  /** The rooms this one stands beside, if the project has more than one. */
  rooms?: Choice
  leave?: { name: string; go: () => void }
  /** The pages of this room. */
  pages?: Choice
}
/** Below this there is no room for three columns: the sides lie over the picture and begin shut. */
export const NARROW = 900
export type Side = 'left' | 'right'
export const isOpen = (room: string, side: Side, first = true) =>
  innerWidth > NARROW && kept(`${room}/${side}`, first)
export const setOpen = (room: string, side: Side, on: boolean) => {
  if (innerWidth > NARROW) keep(`${room}/${side}`, on)
}
const topBar = ({ project, rooms, leave }: Top) =>
  el('header', 'lu lu-top', '', [
    el('b', '', project),
    ...(rooms ? [chips(rooms.list, rooms.now, rooms.go, true)] : []),
    el('i', 'lu-gap'),
    ...(leave ? [button(leave.name, leave.go, { kind: 'quiet' })] : []),
  ])
export function pageBar({ now, list, go }: Choice) {
  return el(
    'nav',
    'lu lu-tabs',
    '',
    list.map(([id, name]) => {
      const b = el('button', `lu-tab${id === now ? ' is-on' : ''}`, name)
      b.type = 'button'
      if (id === now) b.setAttribute('aria-current', 'page')
      b.onclick = () => go(id)
      return b
    }),
  )
}
export type Shell = ReturnType<typeof shell>
/** `room` = the name its open and shut sides are remembered by. */
export function shell(root: HTMLElement, room: string, top: Top) {
  const app = el('div', 'lu-app'),
    left = el('nav', 'lu lu-left'),
    main = el('main', 'lu-main'),
    bar = el('div', 'lu lu-bar'),
    view = el('div', 'lu-view'),
    foot = el('div', 'lu lu-foot'),
    right = el('aside', 'lu lu-right'),
    status = el('footer', 'lu lu-status'),
    pages = el('div', 'lu lu-tabs'),
    end = tips()
  const flip = (side: Side) => {
      const on = app.dataset[side] !== 'open'
      app.dataset[side] = on ? 'open' : 'shut'
      setOpen(room, side, on)
    },
    sides = {
      left: button('', () => flip('left'), { kind: 'quiet', sign: 'left', tip: 'List' }),
      right: button('', () => flip('right'), { kind: 'quiet', sign: 'right', tip: 'Inspector' }),
    }
  for (const side of ['left', 'right'] as const) app.dataset[side] = isOpen(room, side) ? 'open' : 'shut'
  main.append(bar, view, foot)
  app.append(topBar(top), top.pages ? pageBar(top.pages) : pages, left, main, right, status)
  root.replaceChildren(app)
  return {
    ...{ app, left, main, view, foot, right, status },
    /** What stands above the picture, between the two buttons for the sides. */
    says: (...inside: Node[]) => bar.replaceChildren(sides.left, ...inside, sides.right),
    close() {
      end()
      root.replaceChildren()
    },
  }
}
