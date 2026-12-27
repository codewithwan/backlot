/** The screens of the game with their pictures, and taking them anew. */
import { useCallback, useEffect, useState } from 'react'
import { act, begin, useJob } from '../client'
import type { Screen, Size } from '../screens'
import { useFresh } from './useFresh'

type Taken = { screen: string; size: string; file: string; at: number }
type Said = { screens: Screen[]; wrong: string[]; pictures: Taken[]; changed: number }
export type Picture = { url: string; at: number; /** The game was changed since. */ old: boolean }
export type Screens = ReturnType<typeof useScreens>
export function useScreens() {
  const [said, set] = useState<Said | null>(null),
    [wrong, say] = useState(''),
    job = useJob(),
    own = job.name === 'screens_look',
    read = useCallback(
      () =>
        act('screens').then(
          (a) => (set(a.data as Said), say('')),
          (e) => say(String(e.message)),
        ),
      [],
    )
  useFresh(read)
  // every line it says is one more picture
  useEffect(() => {
    if (own) void read()
  }, [own, job.lines.length, job.on, read])
  return {
    ...{ known: !!said, screens: said?.screens ?? [] },
    wrong: said?.wrong.length ? said.wrong : wrong ? [wrong] : [],
    old: said?.pictures.filter((q) => q.at < said.changed).length ?? 0,
    busy: job.on,
    /** What it is doing, or what went wrong the last time. */
    says:
      own && (job.on || job.bad)
        ? (job.lines.findLast((l) => job.on || /did not|wrong|no /.test(l)) ?? '')
        : '',
    picture(id: string, size: Size): Picture | null {
      const q = said?.pictures.find((p) => p.screen === id && p.size === size)
      return (
        (q && {
          ...{ at: q.at, old: q.at < said!.changed },
          url: `/__backlot/picture?file=${encodeURIComponent(q.file)}&at=${q.at}`,
        }) ||
        null
      )
    },
    take: (ids?: string[], sizes?: Size[]) => void begin('screens_look', { ids, sizes }),
  }
}
