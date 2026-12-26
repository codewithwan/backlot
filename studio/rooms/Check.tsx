/** What was put up for somebody to look at: look, say "Good" or what is not right yet, and the next one comes. Nothing else has to be known here. */
import { useState } from 'react'
import type { Card, Verdict } from '../../deeds/review'
import { act } from '../client'
import { Badge, Btn, Empty, Note } from '../parts/Btn'
import { Seg } from '../parts/Chips'
import { Group } from '../parts/Groups'
import { List } from '../parts/List'
import { Room } from '../parts/Room'
import { TextArea } from '../parts/Text'
import { RUN, turning, useStage } from '../stage/live'
import type { Shown } from '../thing'

const STATE: Record<Verdict, string> = { open: 'To look at', again: 'Not yet', good: 'Good' }
function Live({ shown, name, id, moment }: { shown: Shown; name: string; id: string; moment: string }) {
  const { box, look, said } = useStage(shown, name, id, moment, RUN)
  return (
    <>
      <div ref={box} className="s-stage" {...turning(look)} />
      {said.wrong && <Empty>{said.wrong}</Empty>}
    </>
  )
}
/** A thing alive, the game itself, or a picture. */
function Look({ what, shown, name }: { what: string; shown: Shown; name: string }) {
  const [id, moment = ''] = what.split('/')
  if (what === 'play')
    return (
      <div className="s-play">
        <iframe title="The game" src="/" style={{ width: '100%', height: '100%' }} />
      </div>
    )
  if (what.endsWith('.png'))
    return (
      <div className="s-play">
        <img src={`/__backlot/picture?file=${encodeURIComponent(what)}`} alt="What it looks like" />
      </div>
    )
  return <Live {...{ shown, name, id, moment }} />
}
const nameOf = (what: string, { things }: Shown) => {
  const [id, moment] = what.split('/'),
    thing = things.find((t) => t.id === id)
  if (what === 'play') return 'The game'
  if (what.endsWith('.png')) return 'Picture'
  return [thing?.name ?? id, thing?.moments?.find(([k]) => k === moment)?.[1]].filter(Boolean).join(', ')
}
const day = (at: string) =>
  new Date(at).toLocaleString('en', {
    ...{ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
  })
type SayIt = (state: Verdict, words: string) => Promise<void>
function Judge({ card, say }: { card: Card; say: SayIt }) {
  const [words, set] = useState('')
  return (
    <>
      <Group id="check/note" name="What to look at">
        <Note>{card.note || (card.asked ? 'A remark of your own.' : 'Nothing was said about it.')}</Note>
        <Badge how={card.state === 'open' ? undefined : card.state === 'good' ? 'good' : 'bad'}>
          {STATE[card.state]}
        </Badge>
      </Group>
      <Group id="check/say" name="What do you say">
        <Btn wide kind="main" press={() => void say('good', words)}>
          Good
        </Btn>
        <TextArea
          aria-label="What is not right yet"
          placeholder="What is not right yet?"
          rows={4}
          value={words}
          onChange={(e) => set(e.target.value)}
        />
        <Btn wide off={!words.trim()} press={() => void say('again', words)}>
          Not yet
        </Btn>
      </Group>
      {(card.words || card.before) && (
        <Group id="check/before" name="Said so far">
          {card.words && <Note>{`${day(card.said ?? card.at)}: ${card.words}`}</Note>}
          {card.before?.map((b) => (
            <Note
              key={b.said}
            >{`${day(b.said)}, ${STATE[b.state].toLowerCase()}${b.words && `: ${b.words}`}`}</Note>
          ))}
        </Group>
      )}
    </>
  )
}
type Props = {
  shown: Shown
  name: string
  cards: Card[]
  read: () => Promise<void>
  now: string
  go: (id: string) => void
}
export default function Check({ shown, name, cards, read, now, go }: Props) {
  const sorted = (['open', 'again', 'good'] as const).flatMap((s) => cards.filter((c) => c.state === s)),
    card = cards.find((c) => c.id === now) ?? sorted[0],
    [picked, pick] = useState({ id: '', n: 0 }),
    [says, tell] = useState('')
  if (!card)
    return (
      <Room title="Check" page>
        <Empty>
          Nothing waits for you. When Claude has made something, it puts it up here, and you say whether it is
          good.
        </Empty>
      </Room>
    )
  const n = picked.id === card.id ? picked.n : 0,
    say: SayIt = async (state, words) => {
      try {
        tell((await act('review_say', { id: card.id, state, words })).text)
        await read()
        const next = sorted.find((c) => c.state === 'open' && c.id !== card.id)
        go(next?.id ?? card.id)
      } catch (e) {
        tell(String((e as Error).message))
      }
    }
  return (
    <Room
      title={card.title}
      badge={day(card.at)}
      says={says}
      tools={
        card.look.length > 1 && (
          <Seg
            list={card.look.map((l, i) => [String(i), nameOf(l, shown)] as const)}
            now={String(n)}
            on={(k) => pick({ id: card.id, n: Number(k) })}
          />
        )
      }
      left={
        <List
          name="check"
          items={sorted.map((c) => ({ id: c.id, name: c.title, group: STATE[c.state] }))}
          now={card.id}
          on={go}
        />
      }
      right={{ other: <Judge key={card.id + card.state} {...{ card, say }} />, close: () => {} }}
    >
      <Look key={card.id + n} what={card.look[n] ?? 'play'} {...{ shown, name }} />
    </Room>
  )
}
