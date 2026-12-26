/** What is on the screen: the world, and the few words over it. */
import { load, save, View } from 'backlot'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Game } from './world/game'

type State = 'begin' | 'play' | 'done'
const secs = (n: number) => `${n.toFixed(1)} s`

export default function App() {
  const [state, go] = useState<State>('begin'),
    [[now, all], count] = useState([0, 0]),
    [time, setTime] = useState(0),
    [best, setBest] = useState(() => load<number>('best')),
    since = useRef(0),
    game = useMemo(() => new Game({ count: (a, b) => count([a, b]) }), [])
  useEffect(() => {
    game.playing = state === 'play'
  }, [game, state])
  useEffect(() => {
    if (state !== 'play' || !all || now < all) return
    const t = (performance.now() - since.current) / 1000
    setTime(t)
    go('done')
    if (!best || t < best) {
      save('best', t)
      setBest(t)
    }
  }, [state, now, all, best])
  const start = () => {
    game.reset()
    since.current = performance.now()
    go('play')
  }
  return (
    <main className="game">
      <View world={game} glow={0.3} corners={0.25} />
      {state === 'play' && <p className="count">{`${now} / ${all}`}</p>}
      {state !== 'play' && (
        <section className="menu">
          <h1>{state === 'done' ? secs(time) : 'New Game'}</h1>
          <p>{best ? `Best: ${secs(best)}` : 'Arrows or WASD to run, Space to jump'}</p>
          <button type="button" onClick={start}>
            {state === 'done' ? 'Again' : 'Play'}
          </button>
        </section>
      )}
    </main>
  )
}
