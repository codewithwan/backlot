/** The Studio itself: everything in the game, one at a time, alive. Drag to turn, scroll to come closer. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ANGLES, FRONT, type Look } from '../../lens/target'
import type { Shown } from '../thing'
import { Btn, Empty } from '../parts/Btn'
import { Chips, Seg } from '../parts/Chips'
import { Toggle } from '../parts/Dials'
import { type Inside, Row } from '../parts/Groups'
import { List } from '../parts/List'
import { Room } from '../parts/Room'
import { Stage } from '../stage/stage'
import { Values } from './Values'

type Run = { on: boolean; pace: number; whole: boolean }
const PACES = [
    [0.1, '1/10'],
    [0.25, '1/4'],
    [1, '1'],
    [2, '2'],
  ] as const,
  FROM = { half: 'Half', front: 'Front', side: 'Side', back: 'Back', above: 'Above' }

/** Puts the stage into the page and keeps it moving. */
function useStage(shown: Shown, name: string, id: string, moment: string, run: Run) {
  const box = useRef<HTMLDivElement>(null),
    stage = useRef<Stage | null>(null),
    look = useRef<Look>({ ...FRONT, ...ANGLES.half }),
    now = useRef(run),
    [said, say] = useState({ triangles: 0, draws: 0, sizes: [0, 0, 0], wrong: '' })
  now.current = run
  const open = () => {
    try {
      stage.current?.open(id, moment)
      say((s) => ({ ...s, wrong: '' }))
    } catch (e) {
      console.error(e)
      say((s) => ({ ...s, wrong: String(e) }))
    }
  }
  useEffect(() => {
    const s = (stage.current = new Stage(name, shown)),
      at = box.current!
    at.prepend(s.canvas)
    const fit = new ResizeObserver(() => s.resize(Math.max(1, at.clientWidth), Math.max(1, at.clientHeight)))
    fit.observe(at)
    let last = performance.now(),
      n = 0,
      frame = requestAnimationFrame(function go(t) {
        frame = requestAnimationFrame(go)
        const { on, pace, whole } = now.current
        try {
          s.step(on ? Math.min(0.1, (t - last) / 1000) * pace : 0, { ...look.current, whole })
        } catch (e) {
          if (n % 120 === 0) console.error(e)
        }
        last = t
        if (n++ % 20 === 0) say((q) => ({ ...q, ...s.count(), sizes: s.sizes() }))
      })
    return () => {
      cancelAnimationFrame(frame)
      fit.disconnect()
      s.canvas.remove()
      s.close()
      stage.current = null
    }
  }, [shown, name])
  useEffect(open, [shown, id, moment])
  return {
    box,
    look,
    said,
    open,
    step: () => stage.current?.step(1 / 60, { ...look.current, whole: run.whole }),
  }
}
/** Turning with a finger or the mouse, and the wheel. */
function turning(look: { current: Look }) {
  const turn = (e: React.PointerEvent) => {
    if (!e.buttons) return
    const l = look.current
    look.current = {
      ...l,
      yaw: l.yaw - e.movementX * 0.008,
      pitch: Math.max(-1.45, Math.min(1.45, l.pitch + e.movementY * 0.008)),
    }
  }
  return {
    onPointerDown: (e: React.PointerEvent) => e.currentTarget.setPointerCapture(e.pointerId),
    onPointerMove: turn,
    onWheel: (e: React.WheelEvent) => {
      const l = look.current
      look.current = { ...l, zoom: Math.max(0.1, Math.min(6, l.zoom * Math.exp(e.deltaY * 0.001))) }
    },
  }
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
    [run, setRun] = useState<Run>({ on: true, pace: 1, whole: false }),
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
        <Empty>Name a file as "studio" in rakit.json, and let it say what there is to look at.</Empty>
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
