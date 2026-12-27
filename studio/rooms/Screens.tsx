/** Every screen of the game: how one leads to the next, how each looks on every window, alive when one wants to touch it, and a word about what
    should be different, which goes into the plan. */
import { useEffect, useState } from 'react'
import { onWindow, stacked } from '../../lens/ui/window'
import { Btn, Empty } from '../parts/Btn'
import { Seg } from '../parts/Chips'
import { List } from '../parts/List'
import { Room } from '../parts/Room'
import { FLOW, type Screen, type Size, SIZES } from '../screens'
import { day } from './day'
import { LiveScreen, type There } from './LiveScreen'
import { ScreenFlow, ScreenList, Shown } from './ScreenFlow'
import { ScreenSide } from './ScreenSide'
import type { Plan } from './usePlan'
import type { Screens as Kept } from './useScreens'
import './screens.css'

const sizes = Object.entries(SIZES) as [Size, string][]
type Props = {
  all: Kept
  plan: Plan
  id: string
  /** `live` = it runs. */ moment: string
  go: (id: string, moment?: string) => void
  card: (id: string) => void
}
/** All four windows of one screen; a press shows one of them alone. */
function Pictures({ s, all }: { s: Screen; all: Kept }) {
  const [one, show] = useState<Size | null>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && show(null)
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  return (
    <div className={`lu lu-page s-sizes${one ? ' is-one' : ''}`}>
      {sizes
        .filter(([size]) => !one || size === one)
        .map(([size, name]) => {
          const p = all.picture(s.id, size),
            [w, h] = size.split('x')
          return (
            <figure key={size}>
              <button
                type="button"
                className="s-shot"
                style={{ aspectRatio: `${w} / ${h}` }}
                aria-label={one ? 'Show all sizes' : `Show ${name} alone`}
                disabled={!p}
                onClick={() => show(one ? null : size)}
              >
                <Shown s={s} p={p} />
              </button>
              <figcaption>
                <b>{name}</b>
                <span>{`${w} × ${h}`}</span>
                {p && (
                  <span className={p.old ? 'is-old' : ''}>{p.old ? 'older than the game' : day(p.at)}</span>
                )}
              </figcaption>
            </figure>
          )
        })}
    </div>
  )
}
const NONE = `[
  {
    "id": "menu", "name": "Menu",
    "to": [{ "screen": "play", "by": "Play" }]
  },
  {
    "id": "play", "name": "Playing", "after": "menu",
    "steps": [{ "press": "Play" }]
  }
]`
const Nothing = ({ all }: { all: Kept }) => (
  <div className="lu lu-page">
    {all.wrong.map((w) => (
      <Empty key={w}>{w}</Empty>
    ))}
    {all.known && !all.wrong.length && (
      <Empty>
        <span>
          This game does not say yet which screens it has. Write them into studio/screens.json, and name that
          as "screens" in backlot.json. Claude does it when you ask.
        </span>
        <pre className="s-log">{NONE}</pre>
      </Empty>
    )}
  </div>
)
/** On a narrow window the drawing would be too small to read. */
function useNarrow() {
  const [now, set] = useState(stacked)
  useEffect(() => onWindow(() => set(stacked())), [])
  return now
}
export default function Screens({ all, plan, id, moment, go, card }: Props) {
  const { screens } = all,
    s = screens.find((q) => q.id === id),
    live = moment === 'live',
    narrow = useNarrow(),
    [size, setSize] = useState<Size | 'fit'>('fit'),
    [n, again] = useState(0),
    [there, tell] = useState<There>('going'),
    Flow = narrow ? ScreenList : ScreenFlow
  if (!screens.length)
    return (
      <Room title="Screens">
        <Nothing all={all} />
      </Room>
    )
  const page = !s ? 'flow' : live ? 'live' : 'pictures',
    waits =
      there === 'going'
        ? 'On the way there…'
        : there === 'there'
          ? 'You are there: play on from here.'
          : there,
    tools = !s ? (
      <>
        <Btn off={all.busy} press={() => all.take(undefined, [FLOW])}>
          {all.busy ? 'Taking them…' : 'Take all pictures anew'}
        </Btn>
      </>
    ) : (
      <>
        <Seg
          list={[
            ['flow', 'All screens'],
            ['pictures', 'Pictures'],
            ['live', 'Live'],
          ]}
          now={page}
          on={(k) => (k === 'flow' ? go('') : go(s.id, k === 'live' ? 'live' : ''))}
        />
        {live ? (
          <>
            <Seg list={[['fit', 'All of it'], ...sizes] as const} now={size} on={setSize} />
            <Btn press={() => again(n + 1)}>Start again</Btn>
          </>
        ) : (
          <Btn off={all.busy || !!s.byHand} press={() => all.take([s.id])}>
            {all.busy ? 'Taking them…' : 'Take anew'}
          </Btn>
        )}
      </>
    )
  return (
    <Room
      title={s ? s.name : 'Screens'}
      badge={s ? undefined : `${screens.length} ${screens.length === 1 ? 'screen' : 'screens'}`}
      says={
        all.wrong[0] ??
        (live
          ? s?.byHand
            ? `The rest is by hand: ${s.byHand}`
            : waits
          : all.says || (all.old ? 'Some pictures are older than the game.' : ''))
      }
      tools={tools}
      left={
        s && (
          <List
            name="screens"
            items={screens.map((q) => ({ id: q.id, name: q.name, group: 'Screens' }))}
            now={s.id}
            on={(k) => go(k, moment)}
          />
        )
      }
      right={
        s && { other: <ScreenSide key={s.id} {...{ s, screens, plan, card }} open={(k) => go(k, moment)} /> }
      }
    >
      {!s ? (
        <Flow screens={screens} picture={(k) => all.picture(k, FLOW)} open={(k) => go(k)} />
      ) : live ? (
        <LiveScreen
          key={s.id + n}
          list={screens}
          id={s.id}
          size={size === 'fit' ? undefined : size}
          told={tell}
        />
      ) : (
        <Pictures key={s.id} {...{ s, all }} />
      )}
    </Room>
  )
}
