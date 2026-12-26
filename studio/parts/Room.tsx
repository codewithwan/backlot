/** Every page of the Studio is one of these: list on the left, whatever is looked at in the middle, inspector on the right. */
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { type Rail, rail } from '../../lens/ui/rail'
import { hintText, isOpen, setOpen, type Side } from '../../lens/ui/shell'
import { tips } from '../../lens/ui/tip'
import { Badge, Btn } from './Btn'
import { Seg } from './Chips'
import { Groups, type Inside } from './Groups'

export const InRoom = createContext<Rail>({ project: '', list: [], now: '', go: () => {} })

/** A few pages of the same room, beside its name. */
export type Pages<T extends string = string> = {
  list: readonly (readonly [T, string])[]
  now: T
  go: (page: T) => void
}
/** Something that was opened at the side and is closed again. */
export type Opened = { other: ReactNode; close: () => void }
export type RoomProps<T extends string = string> = {
  title: ReactNode
  badge?: ReactNode
  pages?: Pages<T>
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
/** The rail of lens/ui/rail.ts. It is drawn anew when something on it changes, not with every picture of the page. */
function Rooms() {
  const at = useRef<HTMLDivElement>(null),
    of = useContext(InRoom),
    now = useRef(of)
  now.current = of
  const seen = JSON.stringify([of.project, of.mark, of.list, of.now, of.leave?.name])
  useEffect(() => {
    const { go, leave, ...rest } = now.current,
      made = rail({
        ...rest,
        go: (id) => now.current.go(id),
        leave: leave && { name: leave.name, go: () => now.current.leave?.go() },
      })
    at.current!.replaceChildren(made.box)
    return made.end
  }, [seen])
  return <div ref={at} className="s-list" />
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
export function Room<T extends string>(p: RoomProps<T>) {
  const { now } = useContext(InRoom),
    { open, flip } = useSides(now, p.shy),
    opened = p.right && 'other' in p.right ? p.right : null,
    side = (k: Side) => (p[k] ? (open[k] || (k === 'right' && opened) ? 'open' : 'shut') : 'none')
  useEffect(tips, [])
  return (
    <div className="lu-app studio" data-left={side('left')} data-right={side('right')}>
      <Rooms />
      {p.left && open.left && <nav className="lu lu-left">{p.left}</nav>}
      <main className="lu-main">
        <div className="lu lu-bar">
          {p.left && <Btn kind="quiet" sign="left" tip="List" press={() => flip('left')} />}
          <h2>{p.title}</h2>
          {p.badge && <Badge>{p.badge}</Badge>}
          {p.pages && <Seg list={p.pages.list} now={p.pages.now} on={p.pages.go} />}
          <span className="lu-says" role="status">
            {p.says}
          </span>
          <i className="lu-gap" />
          {p.tools}
          {!!p.hints?.length && <Btn kind="quiet" sign="keys" tip={hintText(p.hints)} press={() => {}} />}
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
    </div>
  )
}
