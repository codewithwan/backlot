/** Which page is shown, and what somebody has chosen so far. The world behind it is one and the same from the title to the end of a match. */
import { sound, View } from 'backlot'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Match } from './Match'
import { Menu, type Page, type Wishes } from './menu/Menu'
import { PLAYERS } from './players'
import { hear, open } from './world/hear'
import { ready } from './world/load'
import { bodyOf } from './world/looks'
import { Show } from './world/show'
import type { Street } from './world/street'
import { CAMERA } from './world/values'

const FIRST: Wishes = { at: 0, move: 'stand', wear: 'daily', kind: 'plastic', mood: 'puddles', loud: true }
export default function App() {
  const [page, go] = useState<Page>('title'),
    [w, set] = useState(FIRST),
    [street, enter] = useState<Street | null>(null),
    held = useRef<number | null>(null),
    show = useMemo(() => new Show(), []),
    p = PLAYERS[w.at],
    wish = (q: Partial<Wishes>) => set((was) => ({ ...was, ...q }))
  // everybody is read while the first one is looked at
  useEffect(
    () =>
      void ready([bodyOf(p.id, w.wear)])
        .then(() => ready(PLAYERS.map((q) => bodyOf(q.id, 'daily'))))
        .then(() => ready(PLAYERS.map((q) => q.id))),
    [],
  )
  useEffect(() => show.choose(p.id), [show, p])
  // on the title he plays with the ball by himself
  useEffect(() => show.play(page === 'title' ? 'dribble' : w.move), [show, page, w.move])
  useEffect(() => show.dress(w.wear, w.kind), [show, w.wear, w.kind])
  useEffect(() => show.air(w.mood), [show, w.mood])
  useEffect(() => sound.volume(w.loud ? 1 : 0), [w.loud])
  useEffect(() => {
    show.page = page
  }, [show, page])
  const begin = (auto = false) => {
      const s = show.begin({ wear: w.wear, kind: w.kind, hero: p.id, auto, wet: w.mood !== 'afternoon' })
      // for whoever tries the game out by a script: test/walk.js, studio/screens.json
      Object.assign(globalThis, { tarkam: s })
      enter(s)
    },
    back = () => {
      show.finish()
      enter(null)
      go('title')
    }
  return (
    <main
      className="game"
      onPointerDown={() => open(w.mood)}
      onClick={(e) => {
        if ((e.target as Element).closest('button')) hear('button')
      }}
    >
      <div
        className="field"
        onPointerDown={(e) => {
          held.current = e.clientX
        }}
        onPointerMove={(e) => {
          if (held.current === null || street) return
          show.turn((held.current - e.clientX) * 0.008)
          held.current = e.clientX
        }}
        onPointerUp={() => {
          held.current = null
        }}
        onPointerLeave={() => {
          held.current = null
        }}
      >
        <View world={show} open={CAMERA.open} />
      </div>
      {street ? (
        <Match street={street} loud={w.loud} voice={() => wish({ loud: !w.loud })} again={() => begin(street.match.auto)} back={back} />
      ) : (
        <Menu page={page} w={w} wish={wish} go={go} begin={begin} />
      )}
    </main>
  )
}
