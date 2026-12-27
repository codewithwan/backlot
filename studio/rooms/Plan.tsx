/** The plan: every wish as a card, from the first thought to "good". The person and Claude both write here, into plan.json of the game. */
import { useEffect, useRef, useState } from 'react'
import { keys } from '../../lens/ui/keys'
import type { Card } from '../../deeds/review'
import type { CommitKind } from '../commits'
import { Btn, Empty } from '../parts/Btn'
import { Menu } from '../parts/Menu'
import { Room } from '../parts/Room'
import { TextBox } from '../parts/Text'
import { ASIDE, type Column, COLUMNS, fits, type SeenCard } from '../plan'
import { Board, places } from './PlanBoard'
import { type Known, PlanCard } from './PlanCard'
import { NewCard } from './PlanNew'
import type { Plan as Kept } from './usePlan'
import './plan.css'

type Props = {
  plan: Kept
  /** What was put up, and what was said to it. */ put: Card[]
  now: string
  open: (id: string) => void
  /** To a thing or a screen, by its word in the plan. */ go: (what: string) => void
  look: (review: string) => void
  known: Known
  nameOf: (what: string) => string
}
const five = Object.keys(COLUMNS) as Column[]
/** The two keys of the board. They are not for somebody who is typing. */
function useKeys(add: () => void, find: () => void) {
  const now = useRef({ add, find })
  now.current = { add, find }
  useEffect(() => keys(() => ({ n: () => now.current.add(), '/': () => now.current.find() })), [])
}
function Tools({ find, set, kind, pick, cards, aside, flip, add }: ToolProps) {
  const count = (k?: CommitKind) => cards.filter((c) => !k || c.kind === k).length,
    kinds = [...new Set(cards.map((c) => c.kind))],
    away = cards.filter((c) => c.column === ASIDE).length
  return (
    <>
      <span className="s-find">
        <TextBox
          aria-label="Find a card"
          placeholder="Find"
          value={find}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            set('')
            e.currentTarget.blur()
          }}
        />
      </span>
      {kinds.length > 1 && (
        <Menu
          sign="down"
          on={!!kind}
          label="Only one kind"
          list={() => [
            { id: 'all', name: `Every kind (${count()})`, on: !kind, go: () => pick(null) },
            ...kinds.map((k) => ({ id: k, name: `${k} (${count(k)})`, on: k === kind, go: () => pick(k) })),
          ]}
        >
          {kind ?? 'Every kind'}
        </Menu>
      )}
      {!!(away || aside) && <Btn on={aside} press={flip}>{`Put aside (${away})`}</Btn>}
      <Btn kind="main" press={add}>
        New card
      </Btn>
    </>
  )
}
type ToolProps = {
  find: string
  set: (s: string) => void
  kind: CommitKind | null
  pick: (k: CommitKind | null) => void
  cards: readonly SeenCard[]
  aside: boolean
  flip: () => void
  add: () => void
}
/** Up to where the eyes go first: what waits for the person, else what is being made. */
const first = (cards: readonly SeenCard[]): Column =>
  (['check', 'doing', 'next', 'ideas'] as const).find((k) => cards.some((c) => c.column === k)) ?? 'ideas'
export default function Plan({ plan, put, now, open, go, look, known, nameOf }: Props) {
  const { cards, run } = plan,
    [find, setFind] = useState(''),
    [kind, pick] = useState<CommitKind | null>(null),
    [aside, showAside] = useState(false),
    [adding, add] = useState<Column | null>(null),
    [tab, turn] = useState<Column | null>(null),
    card = cards.find((c) => c.id === now),
    seen = cards.filter((c) => (!kind || c.kind === kind) && fits(c, find)),
    columns: Column[] = aside || card?.column === ASIDE ? [...five, ASIDE] : five,
    begin = (k: Column) => {
      open('')
      add(k)
    }
  useKeys(
    () => begin('next'),
    () => document.querySelector<HTMLElement>('.s-find input')?.focus(),
  )
  const move = (id: string, to: Column, before?: string) => {
    const at = document.activeElement?.closest('[data-card]')
    if (to === ASIDE && now === id) open('')
    void plan.move(id, to, before)
    // it is another element in another column: the keys go on where they were
    if (at)
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-card="${id}"] .s-open`)?.focus())
  }
  const right = adding
    ? {
        ...{ whole: true },
        other: (
          <NewCard
            to={adding}
            run={run}
            close={() => add(null)}
            done={(c) => {
              add(null)
              turn(c.column)
            }}
          />
        ),
      }
    : card && {
        ...{ whole: true },
        other: (
          <PlanCard
            key={card.id}
            {...{ card, run, known, nameOf, go, move }}
            places={() => places(card, cards, move)}
            close={() => open('')}
            put={put.find((r) => r.id === card.review)}
            look={() => look(card.review!)}
          />
        ),
      }
  return (
    <Room
      title="Plan"
      badge={
        plan.known ? `${cards.filter((c) => c.column !== 'done' && c.column !== ASIDE).length} open` : ''
      }
      says={plan.known ? plan.wrong || plan.says : ''}
      right={right || undefined}
      tools={
        plan.known && (
          <Tools
            {...{ find, kind, pick, cards, aside }}
            set={setFind}
            flip={() => showAside(!aside)}
            add={() => begin(tab === 'ideas' || tab === 'doing' ? tab : 'next')}
          />
        )
      }
      hints={[
        ['N', 'a new card'],
        ['/', 'find'],
        ['↑↓←→', 'from card to card'],
        ['Shift ↑↓←→', 'take the card along'],
        ['Enter', 'open it'],
      ]}
    >
      {plan.known ? (
        <Board
          {...{ columns, move, nameOf }}
          cards={seen}
          all={cards}
          tab={tab ?? card?.column ?? first(cards)}
          turn={turn}
          now={now}
          finding={!!(find || kind)}
          verdict={(c) => put.find((r) => r.id === c.review)?.state}
          open={(id) => {
            add(null)
            // the panel may leave room for one column only: the one with this card
            turn(cards.find((c) => c.id === id)?.column ?? null)
            open(id === now ? '' : id)
          }}
          add={begin}
        />
      ) : (
        <div className="lu lu-page">
          <Empty>{plan.wrong || 'Reading…'}</Empty>
        </div>
      )}
    </Room>
  )
}
