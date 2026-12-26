/** The room Check with the things of this game, alive. */
import type { Card } from '../../deeds/review'
import { Empty } from '../parts/Btn'
import { Room } from '../parts/Room'
import { RUN, turning, useStage } from '../stage/live'
import type { Shown } from '../thing'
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
}
export default function Check({ shown, name, ...rest }: Props) {
  const nameOf = (what: string) => {
    const [id, moment] = what.split('/'),
      thing = shown.things.find((t) => t.id === id)
    return [thing?.name ?? id, thing?.moments?.find(([k]) => k === moment)?.[1]].filter(Boolean).join(', ')
  }
  return <Room {...useCheck({ ...rest, nameOf, show: (what) => <Live {...{ shown, name, what }} /> })} />
}
