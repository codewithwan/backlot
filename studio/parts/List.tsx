/** The left side of a room. The list itself is lens/ui/list.ts, the same one that Lens has. */
import { type RefObject, useEffect, useRef } from 'react'
import { type Item, type List as Made, list } from '../../lens/ui/list'

export type ListRef = RefObject<Made | null>
type Props = {
  name: string
  items: readonly Item[]
  now: string
  on: (id: string) => void
  search?: string
  shut?: (group: string) => boolean
  /** For the keys of the page: up, down and search. */
  hold?: ListRef
}
export function List({ name, items, now, on, search, shut, hold }: Props) {
  const box = useRef<HTMLDivElement>(null),
    made = useRef<Made | null>(null),
    choose = useRef(on)
  choose.current = on
  useEffect(() => {
    const at = box.current!,
      l = list(at, { name, search, shut, on: (id) => choose.current(id) })
    made.current = l
    if (hold) hold.current = l
    return () => {
      at.replaceChildren()
      if (hold) hold.current = null
    }
  }, [name, search]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => made.current?.set(items, now), [items, now, name, search])
  return <div ref={box} className="s-list" />
}
/** What a list of a page does: it goes to the place of that name. */
export const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })
