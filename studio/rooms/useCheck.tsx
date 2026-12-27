/** What was put up for somebody to look at: look, say "Good" or what is not right yet, and the next one comes. Nothing else has to be known here.
    A Studio with things of its own kind says how it shows and names them. */
import { Fragment, type ReactNode, useState } from 'react'
import type { Card, Verdict } from '../../deeds/review'
import { act } from '../client'
import { Badge, Btn, Empty, Note } from '../parts/Btn'
import { Seg } from '../parts/Chips'
import { Group } from '../parts/Groups'
import { List } from '../parts/List'
import { TextArea } from '../parts/Text'
import type { PlanCard } from '../plan'
import { day } from './day'
import { forget, useDraft } from './useDraft'

const STATE: Record<Verdict, string> = { open: 'To look at', again: 'Not yet', good: 'Good' }
/** The game itself, or a picture. Null for a thing of the Studio. */
const plain = (what: string) =>
  what === 'play' ? (
    <div className="s-play">
      <iframe title="The game" src="/" style={{ width: '100%', height: '100%' }} />
    </div>
  ) : what.endsWith('.png') ? (
    <div className="s-play">
      <img src={`/__backlot/picture?file=${encodeURIComponent(what)}`} alt="What it looks like" />
    </div>
  ) : null
type SayIt = (state: Verdict, words: string) => Promise<void>
type Judged = { card: Card; say: SayIt; wish?: PlanCard; toPlan?: (id: string) => void }
function Judge({ card, say, wish, toPlan }: Judged) {
  const [words, set] = useDraft(`check/${card.id}`)
  const before = [
    ...(card.words ? [{ said: card.said ?? card.at, state: card.state, words: card.words }] : []),
    ...(card.before ?? []),
  ]
  return (
    <>
      <div className="s-note">
        <p>{card.note || (card.asked ? 'A remark of your own.' : 'Nothing was said about it.')}</p>
        {card.state !== 'open' && (
          <Badge how={card.state === 'good' ? 'good' : 'bad'}>{STATE[card.state]}</Badge>
        )}
        {wish?.words && wish.words !== card.words && (
          <blockquote className="s-wish">
            <small>You wanted</small>
            {wish.words}
          </blockquote>
        )}
        {wish && toPlan && (
          <Btn kind="quiet" press={() => toPlan(wish.id)}>
            Its card in the plan
          </Btn>
        )}
      </div>
      {!!before.length && (
        <Group id="check/before" name="Said so far">
          {before.map((b) => (
            <Note
              key={b.said}
            >{`${day(b.said)}, ${STATE[b.state].toLowerCase()}${b.words && `: ${b.words}`}`}</Note>
          ))}
        </Group>
      )}
      <div className="s-say">
        <TextArea
          aria-label="What is not right yet"
          placeholder="What is not right yet?"
          rows={3}
          value={words}
          onChange={(e) => set(e.target.value)}
        />
        <div>
          <Btn off={!words.trim()} press={() => void say('again', words)}>
            Not yet
          </Btn>
          <Btn kind="main" press={() => void say('good', words)}>
            Good
          </Btn>
        </div>
      </div>
    </>
  )
}
type Props = {
  cards: Card[]
  read: () => Promise<void>
  /** Which one is looked at. */ now: string
  go: (id: string) => void
  /** A thing of the Studio, such as robot/run: how it is called, and how it is shown. */
  nameOf: (what: string) => string
  show: (what: string) => ReactNode
  /** The card of the plan it answers, and the way there. A Studio without a plan has neither. */
  wish?: (review: string) => PlanCard | undefined
  toPlan?: (id: string) => void
}
/** All of a room but its frame: hand it to <Room>. */
export function useCheck({ cards, read, now, go, nameOf, show, wish, toPlan }: Props) {
  const sorted = (['open', 'again', 'good'] as const).flatMap((s) => cards.filter((c) => c.state === s)),
    card = cards.find((c) => c.id === now) ?? sorted[0],
    [picked, pick] = useState({ id: '', n: 0 }),
    [says, tell] = useState('')
  if (!card)
    return {
      ...{ title: 'Check', page: true },
      children: (
        <Empty>
          Nothing waits for you. When Claude has made something, it puts it up here, and you say whether it is
          good.
        </Empty>
      ),
    }
  const n = picked.id === card.id ? picked.n : 0,
    say: SayIt = async (state, words) => {
      try {
        tell((await act('review_say', { id: card.id, state, words })).text)
        forget(`check/${card.id}`)
        await read()
        const next = sorted.find((c) => c.state === 'open' && c.id !== card.id)
        go(next?.id ?? card.id)
      } catch (e) {
        tell(String((e as Error).message))
      }
    }
  const what = card.look[n] ?? 'play',
    called = (l: string) => (l === 'play' ? 'The game' : l.endsWith('.png') ? 'Picture' : nameOf(l))
  return {
    ...{ title: card.title, badge: day(card.at), says },
    tools: card.look.length > 1 && (
      <Seg
        list={card.look.map((l, i) => [String(i), called(l)] as const)}
        now={String(n)}
        on={(k) => pick({ id: card.id, n: Number(k) })}
      />
    ),
    left: (
      <List
        name="check"
        items={sorted.map((c) => ({ id: c.id, name: c.title, group: STATE[c.state] }))}
        now={card.id}
        on={go}
      />
    ),
    right: { other: <Judge key={card.id + card.state} {...{ card, say, toPlan }} wish={wish?.(card.id)} /> },
    children: <Fragment key={card.id + n}>{plain(what) ?? show(what)}</Fragment>,
  }
}
