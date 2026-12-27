/** The room Check with the things of this game, alive. */
import type { Card } from '../../deeds/review'
import { Empty } from '../parts/Btn'
import { Room } from '../parts/Room'
import { RUN, turning, useStage } from '../stage/live'
import type { Shown } from '../thing'
import type { SeenCard } from '../plan'
import { type Screen, screenOf } from '../screens'
import { LiveScreen } from './LiveScreen'
import { useCheck } from './useCheck'

function Live({ shown, name, what }: { shown: Shown; name: string; what: string }) {
  const [id, moment = ''] = what.split('/'),
    { box, look, said } = useStage(shown, name, id, moment, RUN)
  return (
    <>
      <div ref={box} className="s-stage" {...turning(look)} />
      {said.wrong && <Empty>{said.wrong}</Empty>}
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
  nameOf: (what: string) => string
  screens: readonly Screen[]
  /** The card of the plan that a review answers. */ wish: (review: string) => SeenCard | undefined
  toPlan: (id: string) => void
}
export default function Check({ shown, name, screens, ...rest }: Props) {
  const show = (what: string) => {
    const id = screenOf(what)
    return id ? <LiveScreen list={screens} id={id} /> : <Live {...{ shown, name, what }} />
  }
  return <Room {...useCheck({ ...rest, show })} />
}
