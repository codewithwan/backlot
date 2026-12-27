/** The Studio itself: everything in the game, one at a time, alive. Drag to turn, scroll to come closer. */
import { useEffect, useMemo, useState } from 'react'
import { ANGLES } from '../../lens/target'
import type { Shown } from '../thing'
import { act } from '../client'
import { Btn, Empty, Note } from '../parts/Btn'
import { Chips, Seg } from '../parts/Chips'
import { Toggle } from '../parts/Dials'
import { type Inside, Row } from '../parts/Groups'
import { List } from '../parts/List'
import { Room } from '../parts/Room'
import { TextArea } from '../parts/Text'
import { type Run, RUN, turning, useStage } from '../stage/live'
import { useDraft } from './useDraft'
import { Values } from './Values'

const PACES = [
    [0.1, '1/10'],
    [0.25, '1/4'],
    [1, '1'],
    [2, '2'],
  ] as const,
  FROM = { half: 'Half', front: 'Front', side: 'Side', back: 'Back', above: 'Above' }

/** A remark goes to where an AI reads before it begins to work: room Check. */
function Remark({ look, title }: { look: string; title: string }) {
  const [words, set] = useDraft(`remark/${look}`),
    [said, tell] = useState('')
  const send = async () => {
    try {
      tell((await act('review_say', { state: 'again', words, title, look: [look] })).text)
      set('')
    } catch (e) {
      tell(String((e as Error).message))
    }
  }
  return (
    <>
      <TextArea
        aria-label="What should be different"
        placeholder="What should be different?"
        rows={3}
        value={words}
        onChange={(e) => set(e.target.value)}
      />
      <Btn wide off={!words.trim()} press={() => void send()}>
        Tell Claude
      </Btn>
      {said && <Note role="status">{said}</Note>}
    </>
  )
}
type Props = {
  shown: Shown
  name: string
  id: string
  moment: string
  put: (id: string, moment: string) => void
  film: () => void
}
export default function Things({ shown, name, id, moment, put, film }: Props) {
  const thing = shown.things.find((t) => t.id === id) ?? shown.things[0],
    [run, setRun] = useState<Run>(RUN),
    { box, look, said, open, step } = useStage(shown, name, thing?.id ?? '', moment, run),
    items = useMemo(() => shown.things.map(({ id, name, group }) => ({ id, name, group })), [shown])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement) return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        setRun((r) => ({ ...r, on: !r.on }))
      } else if (e.code === 'ArrowRight') step()
      else if (e.code === 'KeyR') open()
      else if (e.code === 'KeyF') film()
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })
  if (!thing)
    return (
      <Room title="Nothing here yet" page>
        <Empty>Name a file as "studio" in backlot.json, and let it say what there is to look at.</Empty>
      </Room>
    )
  const at = moment || (thing.moments?.[0]?.[0] ?? ''),
    [w, h, d] = said.sizes.map((n) => n.toFixed(2)),
    right: Inside = {
      what: {
        inside: (
          <>
            <Row name="Id">{thing.id}</Row>
            <Row name="Wide, high, deep">{`${w} × ${h} × ${d}`}</Row>
            <Row name="Triangles">{said.triangles.toLocaleString('en')}</Row>
            <Row name="Drawn in">{`${said.draws} pieces`}</Row>
          </>
        ),
      },
      checks: { inside: <Remark key={thing.id + at} look={`${thing.id}/${at}`} title={thing.name} /> },
      ...(thing.moments && {
        moments: { inside: <Chips list={thing.moments} now={at} on={(m) => put(thing.id, m)} /> },
      }),
      light: {
        inside: (
          <Toggle on={!run.whole} set={(on) => setRun({ ...run, whole: !on })}>
            Its own sky and fog
          </Toggle>
        ),
      },
      ...(shown.values && { numbers: { inside: <Values all={shown.values} /> } }),
    }
  return (
    <Room
      title={thing.name}
      badge={thing.group}
      left={<List name="things" search="Search" items={items} now={thing.id} on={(k) => put(k, '')} />}
      right={right}
      tools={
        <Seg
          list={[
            ['live', 'Live'],
            ['film', 'Film'],
          ]}
          now="live"
          on={(k) => k === 'film' && film()}
        />
      }
      foot={
        <>
          <Btn
            sign={run.on ? 'pause' : 'play'}
            tip={run.on ? 'Stop' : 'Play'}
            press={() => setRun({ ...run, on: !run.on })}
          />
          <Btn sign="on" tip="One picture" press={step} />
          <Btn sign="back" tip="From the beginning" press={open} />
          <Seg list={PACES} now={run.pace} on={(pace) => setRun({ ...run, pace })} />
          <i className="lu-gap" />
          <Seg
            list={Object.entries(FROM)}
            on={(k) => void (look.current = { ...look.current, ...ANGLES[k], zoom: 1 })}
          />
        </>
      }
      says={said.wrong}
      hints={[
        ['Space', 'play'],
        ['→', 'one picture'],
        ['R', 'again'],
        ['F', 'film'],
      ]}
    >
      <div ref={box} className="s-stage" {...turning(look)} />
    </Room>
  )
}
