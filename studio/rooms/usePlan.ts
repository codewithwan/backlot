/** The plan in the page. What is moved stands at its new place at once; when the server says no, it goes back and says why. */
import { useCallback, useState } from 'react'
import { act } from '../client'
import { type Column, moved, type SeenCard } from '../plan'
import { useFresh } from './useFresh'

const words = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e)
  return /^nothing here is called/.test(text)
    ? 'This Studio was started before it knew this. Stop it, and start it again: bun run studio'
    : text
}
export type Plan = ReturnType<typeof usePlan>
export function usePlan() {
  const [cards, set] = useState<SeenCard[] | null>(null),
    [says, say] = useState(''),
    [wrong, setWrong] = useState(''),
    read = useCallback(
      () =>
        act('plan_read').then(
          (a) => {
            set(a.data as SeenCard[])
            setWrong('')
          },
          (e) => setWrong(words(e)),
        ),
      [],
    )
  useFresh(read)
  /** Gives back the card it was about, or nothing when it was refused. */
  const run = useCallback(
    async (name: string, q: object): Promise<SeenCard | null> => {
      try {
        const a = await act(name, { ...q })
        say(a.text)
        return a.data as SeenCard
      } catch (e) {
        say(words(e))
        return null
      } finally {
        await read()
      }
    },
    [read],
  )
  const move = (id: string, to: Column, before?: string) => {
    const seen = cards?.find((c) => c.id === id)?.rev
    set((all) => all && moved(all, id, to, before))
    return run('plan_move', { id, to, before, seen })
  }
  return { cards: cards ?? [], known: !!cards, says, wrong, run, move }
}
