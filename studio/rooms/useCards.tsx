import { useCallback, useEffect, useState } from 'react'
import type { Card } from '../../deeds/review'
import { act } from '../client'

/** All of them, and read again whenever the file changes. */
export function useCards() {
  const [cards, set] = useState<Card[]>([]),
    read = useCallback(
      () =>
        act('review_read', { all: true }).then(
          (a) => set(a.data as Card[]),
          () => {},
        ),
      [],
    )
  useEffect(() => {
    void read()
    addEventListener('focus', read)
    import.meta.hot?.on('backlot:changed', read)
    return () => {
      removeEventListener('focus', read)
      import.meta.hot?.off('backlot:changed', read)
    }
  }, [read])
  return { cards, read }
}
