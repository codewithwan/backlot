import { useCallback, useState } from 'react'
import type { Card } from '../../deeds/review'
import { act } from '../client'
import { useFresh } from './useFresh'

/** All that was put up, and read again whenever the file changes. */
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
  useFresh(read)
  return { cards, read }
}
