/** The Studio of any game made with Backlot: its plan, its screens and things, the game itself, its sounds and files, git and the finished app. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { SoundFile } from '../lens/target'
import type { RoomSign } from '../lens/ui/roomSigns'
import { type Place, readPlace, type RoomId, ROOMS, writePlace } from './address'
import { files } from './client'
import { Empty } from './parts/Btn'
import { InRoom, Room } from './parts/Room'
import { useBuild } from './rooms/useBuild'
import { useCards } from './rooms/useCards'
import { useFiles } from './rooms/useFiles'
import { useGit } from './rooms/useGit'
import { usePlan } from './rooms/usePlan'
import { useScreens } from './rooms/useScreens'
import { type Screen, SCREEN, screenOf } from './screens'
import type { Shown } from './thing'
import './studio.css'

const Check = lazy(() => import('./rooms/Check')),
  Plan = lazy(() => import('./rooms/Plan')),
  Screens = lazy(() => import('./rooms/Screens')),
  Things = lazy(() => import('./rooms/Things')),
  Film = lazy(() => import('./rooms/Film')),
  Play = lazy(() => import('./rooms/Play'))
const Git = () => <Room {...useGit()} />
const Build = () => <Room {...useBuild()} />
const Files = () => <Room {...useFiles()} />

/** Those whose picture has another name. */
const SIGN: Partial<Record<string, RoomSign>> = { plan: 'board', screens: 'menus' }
/** The address, and going somewhere else. Back and forward of the browser work. */
function usePlace() {
  const [place, set] = useState<Place>(() => readPlace(location.hash))
  useEffect(() => {
    const on = () => set(readPlace(location.hash))
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((q: Partial<Place>) => {
    location.hash = writePlace({ ...readPlace(location.hash), ...q })
  }, [])
  return [place, go] as const
}
/** Those the engine can play. */
function useSounds() {
  const [all, set] = useState<SoundFile[] | null>(null)
  useEffect(() => {
    files().then(
      (l) =>
        set(
          l
            .filter((f) => f.path.endsWith('.mp3'))
            .map(({ path }) => {
              const [name, ...up] = path.split('/').reverse()
              return { id: name.replace('.mp3', ''), name, group: up[0] ?? 'Sounds', url: `/${path}` }
            }),
        ),
      () => set([]),
    )
  }, [])
  return all
}
/** What the plan and the room Check call a thing, a moment of it, or a screen. */
function useNames(shown: Shown, screens: readonly Screen[]) {
  return useMemo(() => {
    const nameOf = (what: string) => {
      const id = screenOf(what)
      if (id) return screens.find((s) => s.id === id)?.name ?? id
      const [own, moment] = what.split('/'),
        thing = shown.things.find((t) => t.id === own)
      return [thing?.name ?? own, thing?.moments?.find(([k]) => k === moment)?.[1]].filter(Boolean).join(', ')
    }
    const known = [
      { group: 'Screens', list: screens.map((s) => [SCREEN + s.id, s.name] as const) },
      { group: 'Things', list: shown.things.map((t) => [t.id, t.name] as const) },
    ].filter((g) => g.list.length)
    return { nameOf, known }
  }, [shown, screens])
}
export function Studio({ shown, name }: { shown: Shown; name: string }) {
  const [place, go] = usePlace(),
    sounds = useSounds(),
    { cards, read } = useCards(),
    plan = usePlan(),
    screens = useScreens(),
    { nameOf, known } = useNames(shown, screens.screens),
    waiting = cards.filter((c) => c.state === 'open').length,
    // what was looked at last, also after a visit to another room
    [last, keep] = useState({ id: place.id, moment: place.moment }),
    { room } = place,
    now = place.id ? place : { ...place, ...last }
  // whoever opens the Studio without a wish of their own begins with what waits for them
  useEffect(() => {
    if (waiting && !location.hash) go({ room: 'check' })
  }, [waiting, go])
  const put = (id: string, moment: string) => {
    keep({ id, moment })
    go({ id, moment })
  }
  const rooms = useMemo(
    () => ({
      ...{
        project: name,
        list: ROOMS.map(
          ([k, n]) =>
            [k, n, { sign: SIGN[k], ...(k === 'check' && { count: waiting }), more: k === 'files' }] as const,
        ),
        now: room === 'film' ? 'things' : room,
      },
      go: (k: string) =>
        go({ room: k as RoomId, ...(k === 'things' || k === 'film' ? last : { id: '', moment: '' }) }),
    }),
    [name, room, go, last, waiting],
  )
  const inside = () => {
    if (room === 'check')
      return (
        <Check
          {...{ shown, name, cards, read, nameOf }}
          screens={screens.screens}
          wish={(id) => plan.cards.find((c) => c.review === id)}
          now={place.id}
          go={(id) => go({ id, moment: '' })}
          toPlan={(id) => go({ room: 'plan', id, moment: '' })}
        />
      )
    if (room === 'plan')
      return (
        <Plan
          {...{ plan, known, nameOf }}
          put={cards}
          now={place.id}
          open={(id) => go({ id, moment: '' })}
          go={(what) => {
            const [id, moment = ''] = what.split('/'),
              screen = screenOf(what)
            go(screen ? { room: 'screens', id: screen, moment: '' } : { room: 'things', id, moment })
          }}
          look={(id) => go({ room: 'check', id, moment: '' })}
        />
      )
    if (room === 'screens')
      return (
        <Screens
          {...{ plan }}
          all={screens}
          id={place.id}
          moment={place.moment}
          go={(id, moment = '') => go({ id, moment })}
          card={(id) => go({ room: 'plan', id, moment: '' })}
        />
      )
    if (room === 'play') return <Play />
    if (room === 'git') return <Git />
    if (room === 'build') return <Build />
    if (room === 'files') return <Files />
    if (room === 'things')
      return (
        <Things
          {...{ shown, name, put }}
          id={now.id}
          moment={now.moment}
          film={() => go({ room: 'film', id: now.id, moment: now.moment })}
        />
      )
    if (!sounds) return null
    if (room === 'sounds' && !sounds.length)
      return (
        <Room title="Sounds" page>
          <Empty>There are none yet. Put MP3 files into the folder with pictures and sounds.</Empty>
        </Room>
      )
    return <Film key={room} {...{ shown, put }} sounds={room === 'sounds'} files={sounds} first={now} />
  }
  return (
    <InRoom.Provider value={rooms}>
      <Suspense fallback={<div className="lu lu-page lu-empty">Opening…</div>}>{inside()}</Suspense>
    </InRoom.Provider>
  )
}
