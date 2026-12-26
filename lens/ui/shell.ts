/** The room around everything, as plain elements: the rail with the rooms, the list, the picture with a bar above it, and the inspector. */
import { keep, kept } from './keep'
import { button, chips, el } from './parts'
import { rail, type Rail } from './rail'
import { tips } from './tip'

type Choice = { now: string; list: readonly (readonly [string, string])[]; go: (id: string) => void }
export type Top = {
  project: string
  /** The rooms this one stands beside, if the project has more than one. */
  rooms?: Pick<Rail, 'now' | 'list' | 'go' | 'mark'>
  leave?: Rail['leave']
  /** The pages of this room, a few and short. */
  pages?: Choice
}
export type Hint = readonly [key: string, does: string]
/** What the keys do, all of it at one small button. */
export const hintText = (all: readonly Hint[]) => all.map(([k, does]) => `${k}  ${does}`).join('\n')
/** Below this there is no room for three columns: the sides lie over the picture and begin shut. */
export const NARROW = 900
export type Side = 'left' | 'right'
export const isOpen = (room: string, side: Side, first = true) =>
  innerWidth > NARROW && kept(`${room}/${side}`, first)
export const setOpen = (room: string, side: Side, on: boolean) => {
  if (innerWidth > NARROW) keep(`${room}/${side}`, on)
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
    status = el('span', 'lu-says'),
    { project, rooms, leave, pages } = top,
    places =
      rooms || leave ? rail({ ...{ project, list: [], now: '', go: () => {} }, ...rooms, leave }) : null,
    end = tips()
  let hints: Hint[] = []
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
  status.setAttribute('role', 'status')
  if (!places) app.dataset.rail = 'none'
  app.append(...(places ? [places.box] : []), left, main, right)
  root.replaceChildren(app)
  return {
    ...{ app, left, main, view, foot, right, status },
    /** What the keys do here. */
    keys: (all: Hint[]) => void (hints = all),
    /** What stands above the picture, between the two buttons for the sides: what it is, then what can be done with it. */
    says: (is: Node[], tools: Node[] = []) =>
      bar.replaceChildren(
        ...[sides.left, ...is],
        ...(pages && pages.list.length > 1 ? [chips(pages.list, pages.now, pages.go, true)] : []),
        ...[status, el('i', 'lu-gap'), ...tools],
        ...(hints.length
          ? [button('', () => {}, { kind: 'quiet', sign: 'keys', tip: hintText(hints) })]
          : []),
        sides.right,
      ),
    close() {
      places?.end()
      end()
      root.replaceChildren()
    },
  }
}
