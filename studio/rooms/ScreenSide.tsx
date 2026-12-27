/** What there is to know about one screen, and saying what should be different on it. */
import { Btn, Note } from '../parts/Btn'
import { Group, Row, Sub } from '../parts/Groups'
import { TextArea } from '../parts/Text'
import { placeName, type SeenCard } from '../plan'
import { flow, inWords, type Screen, SCREEN, wayTo } from '../screens'
import { useDraft } from './useDraft'
import type { Plan } from './usePlan'

type Props = {
  s: Screen
  screens: readonly Screen[]
  plan: Plan
  open: (id: string) => void
  card: (id: string) => void
}
export function ScreenSide({ s, screens, plan, open, card }: Props) {
  const [text, set] = useDraft(`screen/${s.id}`),
    about = SCREEN + s.id,
    own = plan.cards.filter((c: SeenCard) => c.about.includes(about)),
    { arrows } = flow(screens),
    name = (id: string) => screens.find((q) => q.id === id)?.name ?? id,
    from = arrows.filter((a) => a.to === s.id),
    to = arrows.filter((a) => a.from === s.id),
    way = wayTo(screens, s)
  const send = async () => {
    if (await plan.run('plan_add', { words: text, column: 'next', about: [about] })) set('')
  }
  return (
    <>
      <div className="s-note">
        <h3>{s.name}</h3>
        {s.about && <p>{s.about}</p>}
        <TextArea
          aria-label={`What should be different on ${s.name}?`}
          placeholder="What should be different here?"
          rows={3}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <Btn wide kind={text.trim() ? 'main' : undefined} off={!text.trim()} press={() => void send()}>
          Put it into the plan
        </Btn>
        {plan.wrong || plan.says ? <Note role="status">{plan.wrong || plan.says}</Note> : null}
      </div>
      <Group id="screens/plan" name="In the plan" count={own.length || ''}>
        {own.map((c) => (
          <button key={c.id} type="button" className="lu-item s-commit" onClick={() => card(c.id)}>
            <span>{c.title}</span>
            <small>{placeName(c.column)}</small>
          </button>
        ))}
        {!own.length && <Note>Nothing yet about this screen.</Note>}
      </Group>
      <Group id="screens/ways" name="Ways">
        {!!to.length && <Sub>Leads to</Sub>}
        {to.map((a) => (
          <Row key={a.to} name={a.by.join(' or ') || 'by itself'}>
            <Btn press={() => open(a.to)}>{name(a.to)}</Btn>
          </Row>
        ))}
        {!!from.length && <Sub>Comes from</Sub>}
        {from.map((a) => (
          <Row key={a.from} name={a.by.join(' or ') || 'by itself'}>
            <Btn press={() => open(a.from)}>{name(a.from)}</Btn>
          </Row>
        ))}
      </Group>
      <Group id="screens/way" name="How the pictures get here" shut>
        {s.byHand && <Note>{`Only by hand: ${s.byHand}`}</Note>}
        {way.map((q, i) => (
          <Note key={i}>{`${i + 1}. ${inWords(q)}`}</Note>
        ))}
        {!way.length && <Note>It is where the game starts.</Note>}
      </Group>
    </>
  )
}
