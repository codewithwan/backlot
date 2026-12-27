/** The game itself, alive, brought to one of its screens by the same presses that the engine makes for the pictures. From there it can be played. */
import { useEffect, useRef, useState } from 'react'
import { IN_PAGE } from '../help'
import { type Screen, wayScript, wayTo } from '../screens'

type Game = Window & { eval: (code: string) => void; test?: (n: number) => void; arrived?: boolean }
/** A browser loads slower than the engine: half a minute for a button to come. */
const PATIENCE = 1800
export type There = 'going' | 'there' | string
/** Gives back what goes on an <iframe>. */
function useWay(list: readonly Screen[], id: string, told: (s: There) => void) {
  const frame = useRef<HTMLIFrameElement>(null),
    stop = useRef(() => {}),
    tell = useRef(told)
  tell.current = told
  useEffect(() => () => stop.current(), [])
  const load = () => {
    stop.current()
    const game = frame.current?.contentWindow as Game | null,
      screen = list.find((s) => s.id === id)
    if (!game || !screen) return
    let n = 0,
      beat = 0
    tell.current('going')
    const go = () => {
      try {
        game.test?.(n++)
        if (game.arrived) return tell.current('there')
        beat = requestAnimationFrame(go)
      } catch (e) {
        tell.current(String((e as Error).message))
      }
    }
    game.eval(IN_PAGE + wayScript(wayTo(list, screen), PATIENCE))
    go()
    stop.current = () => cancelAnimationFrame(beat)
  }
  return { frame, load }
}
type Props = {
  list: readonly Screen[]
  id: string
  /** Such as 844x390; without it, as large as there is room. */ size?: string
  told?: (s: There) => void
}
export function LiveScreen({ list, id, size, told = () => {} }: Props) {
  const box = useRef<HTMLDivElement>(null),
    { frame, load } = useWay(list, id, told),
    [k, scale] = useState(1),
    [w, h] = size?.split('x').map(Number) ?? [0, 0]
  useEffect(() => {
    const at = box.current!,
      fit = new ResizeObserver(() =>
        scale(w ? Math.min(1, (at.clientWidth - 16) / w, (at.clientHeight - 16) / h) : 1),
      )
    fit.observe(at)
    return () => fit.disconnect()
  }, [w, h])
  return (
    <div ref={box} className="s-play">
      <iframe
        ref={frame}
        title="The game"
        src="/"
        onLoad={load}
        style={
          w
            ? { width: w, height: h, transform: `scale(${k})`, flex: 'none' }
            : { width: '100%', height: '100%' }
        }
      />
    </div>
  )
}
