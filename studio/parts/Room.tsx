/** Every page of the Studio is one of these: list on the left, whatever is looked at in the middle, inspector on the right. */
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { isOpen, setOpen, type Side } from '../../lens/ui/shell'
import { tips } from '../../lens/ui/tip'
import { Badge, Btn, Key } from './Btn'
import { Seg } from './Chips'
import { Groups, type Inside } from './Groups'

export type Rooms = {
  project: string
  list: readonly (readonly [string, string])[]
  now: string
  go: (room: string) => void
  /** At the end of the bar at the top. */ end?: ReactNode
}
export const InRoom = createContext<Rooms>({ project: '', list: [], now: '', go: () => {} })

/** Something that was opened at the side and is closed again. */
export type Opened = { other: ReactNode; close: () => void }
export type RoomProps = {
  title: ReactNode
  badge?: ReactNode
  /** At the end of the bar above the picture. */
  tools?: ReactNode
  left?: ReactNode
  /** The groups of the inspector, or something else for that side. */
  right?: Inside | Opened
  /** Under the picture. */
  foot?: ReactNode
  /** What the last button did, or what there is to know. */
  says?: ReactNode
  hints?: readonly (readonly [key: string, does: string])[]
  /** The inspector begins shut, because the picture needs the room. */
  shy?: boolean
  /** The middle is a page of text and tables, not a picture. */
  page?: boolean
  children: ReactNode
}
function Top() {
  const { project, list, now, go, end } = useContext(InRoom)
  return (
    <header className="lu lu-top">
      <b>{project}</b>
      <Seg list={list} now={now} on={(k) => k !== now && go(k)} />
      <i className="lu-gap" />
      {end}
    </header>
  )
}
/** The two sides, open or shut; every room remembers its own. */
function useSides(room: string, shy = false) {
  const first = (side: Side) => isOpen(room, side, side === 'left' || !shy || innerWidth >= 1500),
    [open, set] = useState(() => ({ left: first('left'), right: first('right') }))
  return {
    open,
    flip: (side: Side) => {
      setOpen(room, side, !open[side])
      set({ ...open, [side]: !open[side] })
    },
  }
}
export function Room(p: RoomProps) {
  const { now } = useContext(InRoom),
    { open, flip } = useSides(now, p.shy),
    opened = p.right && 'other' in p.right ? p.right : null,
    side = (k: Side) => (p[k] ? (open[k] || (k === 'right' && opened) ? 'open' : 'shut') : 'none')
  useEffect(tips, [])
  return (
    <div className="lu-app studio" data-left={side('left')} data-right={side('right')}>
      <Top />
      {p.left && open.left && <nav className="lu lu-left">{p.left}</nav>}
      <main className="lu-main">
        <div className="lu lu-bar">
          {p.left && <Btn kind="quiet" sign="left" tip="List" press={() => flip('left')} />}
          <h2>{p.title}</h2>
          {p.badge && <Badge>{p.badge}</Badge>}
          <i className="lu-gap" />
          {p.tools}
          {p.right && (
            <Btn
              kind="quiet"
              sign="right"
              tip={opened ? 'Close' : 'Inspector'}
              press={opened ? opened.close : () => flip('right')}
            />
          )}
        </div>
        <div className="lu-view">{p.page ? <div className="lu lu-page">{p.children}</div> : p.children}</div>
        {p.foot && <div className="lu lu-foot">{p.foot}</div>}
      </main>
      {side('right') === 'open' && (
        <aside className="lu lu-right">{opened ? opened.other : <Groups of={p.right as Inside} />}</aside>
      )}
      <footer className="lu lu-status">
        <span role="status">{p.says}</span>
        <i className="lu-gap" />
        {p.hints?.map(([k, does]) => (
          <span key={k}>
            <Key>{k}</Key> {does}
          </span>
        ))}
      </footer>
    </div>
  )
}
