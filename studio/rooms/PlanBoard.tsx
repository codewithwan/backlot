/** The columns with their cards. On a narrow window one column at a time, and the heads of all of them above it. */
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { strip } from '../../lens/ui/window'
import type { Verdict } from '../../deeds/review'
import { Badge, Btn, Empty } from '../parts/Btn'
import { type Entry, Menu } from '../parts/Menu'
import { type Column, PLACES, placeName, type SeenCard } from '../plan'
import { useDrag } from './useDrag'

export type Move = (id: string, to: Column, before?: string) => void
/** Done is sorted by itself, the newest first. */
const stand = (all: readonly SeenCard[], k: Column) => {
  const own = all.filter((c) => c.column === k)
  return k === 'done' ? own.reverse() : own
}
type Of = { cards: readonly SeenCard[]; verdict: (c: SeenCard) => Verdict | undefined }
/** Every place it can go to, also up and down where it stands. */
export function places(c: SeenCard, all: readonly SeenCard[], move: Move): Entry[] {
  const own = stand(all, c.column),
    at = own.indexOf(c),
    fixed = c.column === 'done'
  return [
    { head: 'Move to' },
    ...PLACES.map((k) => ({
      ...{ id: k, name: placeName(k), on: k === c.column },
      go: () => k !== c.column && move(c.id, k),
    })),
    { head: 'In its column' },
    { id: 'up', name: 'Up', off: fixed || at < 1, go: () => move(c.id, c.column, own[at - 1].id) },
    {
      id: 'down',
      name: 'Down',
      off: fixed || at === own.length - 1,
      go: () => move(c.id, c.column, own[at + 2]?.id),
    },
  ]
}
type CardProps = {
  c: SeenCard
  on: boolean
  gone: boolean
  verdict?: Verdict
  list: () => Entry[]
  open: () => void
  take: ReturnType<typeof useDrag>['take']
  nameOf: (what: string) => string
}
function One({ c, on, gone, verdict, list, open, take, nameOf }: CardProps) {
  const ticked = c.points.filter((q) => q.ok).length,
    more = c.words && !c.words.trim().startsWith(c.title.replace(/…$/, '')) ? c.words : ''
  return (
    <article
      data-card={c.id}
      className={`s-card${on ? ' is-on' : ''}${gone ? ' is-gone' : ''}`}
      onPointerDown={(e) => take(e, c.id)}
    >
      <button type="button" className="s-open" aria-current={on || undefined} onClick={open}>
        {c.title}
      </button>
      <Menu kind="quiet" sign="more" label={`Move ${c.title}`} list={list} />
      {more && <p>{more}</p>}
      <footer>
        <Badge>{c.kind}</Badge>
        {verdict === 'again' && <Badge how="bad">not yet</Badge>}
        {verdict === 'open' && c.column === 'check' && <em>waits for you</em>}
        {c.about.slice(0, 1).map((a) => (
          <span key={a}>{nameOf(a) + (c.about.length > 1 ? ` +${c.about.length - 1}` : '')}</span>
        ))}
        {!!c.points.length && <span>{`${ticked} of ${c.points.length}`}</span>}
        {!!c.notes.length && <span>{`${c.notes.length} ${c.notes.length === 1 ? 'note' : 'notes'}`}</span>}
      </footer>
    </article>
  )
}
const NOTHING: Record<Column, string> = {
  ideas: 'Thoughts for later. Write one down before it is gone.',
  next: 'What Claude makes next, the first card first.',
  doing: 'Nothing is being made just now.',
  check: 'Nothing waits for you.',
  done: 'What you found good comes here.',
  aside: 'Nothing was put aside.',
}
/** The arrows go from card to card; with Shift they take the card along. */
function walk(e: KeyboardEvent<HTMLElement>, columns: readonly Column[], { cards }: Of, move: Move) {
  const id = (e.target as Element).closest<HTMLElement>('[data-card]')?.dataset.card,
    c = cards.find((q) => q.id === id),
    by = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
  if (!c || !by || !(e.target as Element).matches('.s-open')) return
  e.preventDefault()
  const inside = (k: Column) => stand(cards, k),
    own = inside(c.column),
    row = own.indexOf(c),
    focus = (q?: SeenCard) =>
      q && document.querySelector<HTMLElement>(`[data-card="${q.id}"] .s-open`)?.focus()
  if (by[1]) {
    if (!e.shiftKey) return focus(own[row + by[1]])
    if (own[row + by[1]] && c.column !== 'done') move(c.id, c.column, own[row + (by[1] < 0 ? -1 : 2)]?.id)
    return
  }
  for (let i = columns.indexOf(c.column) + by[0]; columns[i]; i += by[0]) {
    if (e.shiftKey) return move(c.id, columns[i])
    const l = inside(columns[i])
    if (l.length) return focus(l[Math.min(row, l.length - 1)])
  }
}
type Props = Of & {
  columns: readonly Column[]
  /** The one that is seen on a narrow window. */ tab: Column
  turn: (k: Column) => void
  now: string
  finding: boolean
  open: (id: string) => void
  add: (k: Column) => void
  move: Move
  nameOf: (what: string) => string
  all: readonly SeenCard[]
}
/** Done grows for ever: the newest are enough. */
const MOST = 30
export function Board(p: Props) {
  const { columns, cards, tab, move } = p,
    { over, take } = useDrag((id, to, before) => move(id, to, to === 'done' ? undefined : before)),
    tabs = useRef<HTMLDivElement>(null)
  useEffect(() => strip(tabs.current!), [])
  const marker = (k: Column, before?: string, first = false) =>
    over?.to === k && (k === 'done' ? first : over.before === before) && <i className="s-here" />
  return (
    <div className="lu s-board" onKeyDown={(e) => walk(e, columns, p, move)}>
      <div ref={tabs} className="s-tabs lu-strip" role="tablist" aria-label="Columns">
        {columns.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            data-col={k}
            aria-selected={k === tab}
            className={over?.to === k ? 'is-over' : ''}
            onClick={(e) => {
              p.turn(k)
              e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' })
            }}
          >
            {placeName(k)}
            <small>{cards.filter((c) => c.column === k).length}</small>
          </button>
        ))}
      </div>
      <div className="s-cols">
        {columns.map((k) => {
          const own = stand(cards, k),
            shown = k === 'done' ? own.slice(0, MOST) : own
          return (
            <section
              key={k}
              data-col={k}
              aria-label={placeName(k)}
              className={`${k === tab ? 'is-now' : ''}${over?.to === k ? ' is-over' : ''}`}
            >
              <header>
                <h3>{placeName(k)}</h3>
                <small>{own.length || ''}</small>
                {(k === 'ideas' || k === 'next' || k === 'doing') && (
                  <Btn kind="quiet" sign="add" tip={`Add to ${placeName(k)}`} press={() => p.add(k)} />
                )}
              </header>
              <div className="s-cards">
                {shown.map((c, i) => (
                  <div key={c.id}>
                    {marker(k, c.id, !i)}
                    <One
                      {...{ c, take, nameOf: p.nameOf, verdict: p.verdict(c) }}
                      on={c.id === p.now}
                      gone={over?.id === c.id}
                      open={() => p.open(c.id)}
                      list={() => places(c, p.all, move)}
                    />
                  </div>
                ))}
                {marker(k, undefined, !shown.length)}
                {!own.length && <Empty>{p.finding ? 'Nothing here fits.' : NOTHING[k]}</Empty>}
                {shown.length < own.length && (
                  <Empty>{`and ${own.length - shown.length} before these`}</Empty>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
