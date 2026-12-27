/** Something half written stays, also when another card is looked at in between or the page is loaded again. */
import { useState } from 'react'

const KEY = 'backlot.draft/'
export function useDraft(name: string) {
  const [text, set] = useState(() => sessionStorage.getItem(KEY + name) ?? '')
  return [
    text,
    (next: string) => {
      set(next)
      if (next) sessionStorage.setItem(KEY + name, next)
      else sessionStorage.removeItem(KEY + name)
    },
  ] as const
}
/** It was sent, by somebody who does not hold it any more. */
export const forget = (name: string) => sessionStorage.removeItem(KEY + name)
