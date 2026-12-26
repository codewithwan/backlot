/** The stage in a page: it moves by itself, and turns under a finger or the mouse. */
import { type MutableRefObject, useEffect, useRef, useState } from 'react'
import { ANGLES, FRONT, type Look } from '../../lens/target'
import type { Shown } from '../thing'
import { Stage } from './stage'

export type Run = { on: boolean; pace: number; whole: boolean }
export const RUN: Run = { on: true, pace: 1, whole: false }

/** Puts the stage into the page and keeps it moving. */
export function useStage(shown: Shown, name: string, id: string, moment: string, run: Run) {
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
export function turning(look: MutableRefObject<Look>) {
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
