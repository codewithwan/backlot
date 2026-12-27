/** Everything on one card of the plan, at the side of the board. */
import { type ReactNode, useState } from 'react'
import type { Card } from '../../deeds/review'
import { type CommitKind, KINDS } from '../commits'
import { Badge, Btn, Code, Note } from '../parts/Btn'
import { Group, Sub } from '../parts/Groups'
import { type Entry, Menu } from '../parts/Menu'
import { TextArea, TextBox } from '../parts/Text'
import { ASIDE, type Column, placeName, type SeenCard } from '../plan'
import { day } from './day'
import { useDraft } from './useDraft'

export type Run = (name: string, q: object) => Promise<SeenCard | null>
/** Everything a card can be about, by its word in the plan. */
export type Known = { group: string; list: readonly (readonly [string, string])[] }[]
const kinds = Object.keys(KINDS) as CommitKind[]
export const Kinds = ({ now, on }: { now: CommitKind; on: (k: CommitKind) => void }) => (
  <Menu
    sign="down"
    label={`Kind: ${now}`}
    width={240}
    list={() =>
      kinds.map((k) => ({ id: k, name: <Named name={k} says={KINDS[k]} />, on: k === now, go: () => on(k) }))
    }
  >
    {now}
  </Menu>
)
const Named = ({ name, says }: { name: string; says: string }) => (
  <>
    <span>{name}</span>
    <small>{says}</small>
  </>
)
/** The panel itself: what it is called, and the way back. */
export const Sheet = ({
  title,
  close,
  children,
}: {
  title: ReactNode
  close: () => void
  children: ReactNode
}) => (
  <>
    <header className="s-head">
      <h3>{title}</h3>
      <Btn kind="quiet" sign="shut" tip="Close" press={close} />
    </header>
    {children}
  </>
)
function Points({ card, run }: { card: SeenCard; run: Run }) {
  const [text, set] = useDraft(`point/${card.id}`),
    words = card.points.map((q) => q.what),
    put = (points: string[]) => run('plan_edit', { id: card.id, points, seen: card.rev })
  const add = async () => {
    if (text.trim() && (await put([...words, text.trim()]))) set('')
  }
  return (
    <Group
      id="plan/points"
      name="Done when"
      count={card.points.length ? `${card.points.filter((q) => q.ok).length} of ${card.points.length}` : ''}
    >
      {card.points.map((q) => (
        <div key={q.what} className="s-point">
          <button
            type="button"
            role="checkbox"
            aria-checked={q.ok}
            onClick={() => void run('plan_note', { id: card.id, [q.ok ? 'untick' : 'tick']: [q.what] })}
          >
            <i className="s-tick" />
            <span>{q.what}</span>
          </button>
          <Btn
            kind="quiet"
            sign="shut"
            tip="Take it away"
            label={`Take away: ${q.what}`}
            press={() => void put(words.filter((w) => w !== q.what))}
          />
        </div>
      ))}
      <div className="s-line">
        <TextBox
          aria-label="Another point"
          placeholder="It is done when…"
          value={text}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void add()}
        />
        <Btn off={!text.trim() || words.includes(text.trim())} press={() => void add()}>
          Add
        </Btn>
      </div>
    </Group>
  )
}
function Notes({ card, run }: { card: SeenCard; run: Run }) {
  const [text, set] = useDraft(`note/${card.id}`)
  return (
    <Group id="plan/notes" name="Notes" count={card.notes.length || ''}>
      {card.notes.map((n, i) => (
        <div key={i} className="s-said">
          <small>{`${n.by === 'person' ? 'You' : 'Claude'}, ${day(n.at)}`}</small>
          <p>{n.text}</p>
        </div>
      ))}
      <TextArea
        aria-label="A note"
        placeholder="Anything Claude should know about it"
        rows={3}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <Btn
        wide
        off={!text.trim()}
        press={() => void run('plan_note', { id: card.id, text }).then((c) => c && set(''))}
      >
        Write it down
      </Btn>
    </Group>
  )
}
function About({ card, run, known, nameOf, go }: Pick<Props, 'card' | 'run' | 'known' | 'nameOf' | 'go'>) {
  const put = (about: string[]) => void run('plan_edit', { id: card.id, about, seen: card.rev }),
    list = (): Entry[] =>
      known.flatMap(({ group, list }) => [
        { head: group },
        ...list.map(([id, name]) => ({
          ...{ id, name, on: card.about.includes(id) },
          go: () => put(card.about.includes(id) ? card.about.filter((a) => a !== id) : [...card.about, id]),
        })),
      ])
  return (
    <Group id="plan/about" name="What it is about" count={card.about.length || ''}>
      {card.about.map((a) => (
        <div key={a} className="s-line">
          <Btn wide press={() => go(a)}>
            {nameOf(a)}
          </Btn>
          <Btn
            kind="quiet"
            sign="shut"
            tip="Not about this"
            label={`Not about ${nameOf(a)}`}
            press={() => put(card.about.filter((q) => q !== a))}
          />
        </div>
      ))}
      {!!known.length && (
        <Menu wide sign="down" width={260} list={list}>
          Name a screen or a thing
        </Menu>
      )}
    </Group>
  )
}
/** What it is called and what was said. The words from before stay as a note. */
function Change({ card, run }: { card: SeenCard; run: Run }) {
  const [title, setTitle] = useState(card.title),
    [words, setWords] = useState(card.words),
    same = title === card.title && words === card.words
  return (
    <Group id="plan/change" name="Change it" shut>
      <Sub>Title</Sub>
      <TextBox aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Sub>What you want, in your own words</Sub>
      <TextArea
        aria-label="What you want"
        rows={4}
        value={words}
        onChange={(e) => setWords(e.target.value)}
      />
      <Btn
        wide
        off={same || !title.trim()}
        press={() => void run('plan_edit', { id: card.id, title, words, seen: card.rev })}
      >
        Keep the change
      </Btn>
    </Group>
  )
}
type Props = {
  card: SeenCard
  run: Run
  known: Known
  nameOf: (what: string) => string
  /** To the thing or the screen it is about. */ go: (what: string) => void
  places: () => Entry[]
  move: (id: string, to: Column) => void
  close: () => void
  /** What was put up for it. */ put?: Card
  look: () => void
}
export function PlanCard(p: Props) {
  const { card, run, put } = p
  return (
    <Sheet title={card.title} close={p.close}>
      <div className="s-note">
        <blockquote>{card.words || 'A thought of Claude’s. Nobody asked for it yet.'}</blockquote>
        <div className="s-line">
          <Menu sign="down" label={`Stands under ${placeName(card.column)}`} list={p.places}>
            {placeName(card.column)}
          </Menu>
          <Kinds
            now={card.kind}
            on={(kind) => void run('plan_edit', { id: card.id, kind, seen: card.rev })}
          />
          <span>{day(card.at)}</span>
        </div>
        {put && (
          <div className="s-line">
            <Btn kind={put.state === 'open' ? 'main' : undefined} press={p.look}>
              {put.state === 'open' ? 'Look at it' : 'What you looked at'}
            </Btn>
            {put.state !== 'open' && (
              <Badge how={put.state === 'good' ? 'good' : 'bad'}>
                {put.state === 'good' ? 'Good' : 'Not yet'}
              </Badge>
            )}
          </div>
        )}
      </div>
      <Points {...{ card, run }} />
      <Notes {...{ card, run }} />
      <About {...p} />
      {!!card.commits.length && (
        <Group id="plan/commits" name="Commits" count={card.commits.length}>
          {card.commits.map((c) => (
            <Code key={c}>{c}</Code>
          ))}
        </Group>
      )}
      <Change key={card.title + card.words} {...{ card, run }} />
      <div className="s-last">
        {card.column === ASIDE ? (
          <Note>It was put aside. Move it to a column to have it back.</Note>
        ) : (
          <Btn kind="quiet" press={() => p.move(card.id, ASIDE)}>
            Put it aside
          </Btn>
        )}
      </div>
    </Sheet>
  )
}
