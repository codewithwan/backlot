/** The right side: always the groups of lens/ui/groups.ts, in that order, whatever is chosen. */
import { type ReactNode, useState } from 'react'
import { GROUPS, type Groups as Of, inOrder } from '../../lens/ui/groups'
import { keep, kept } from '../../lens/ui/keep'
import type { Head } from '../../lens/ui/parts'
import { Sign } from './Btn'

export type Inside = Of<ReactNode>
/** Something that folds. Whether it is open is remembered by its id. */
export function Group({
  id,
  name,
  count,
  bad,
  shut,
  children,
}: Head & { id: string; name: string; children: ReactNode }) {
  const [on, setOn] = useState(() => kept(id, !shut))
  return (
    <section className="lu-group">
      <button
        type="button"
        className="lu-group-head"
        aria-expanded={on}
        onClick={() => {
          keep(id, !on)
          setOn(!on)
        }}
      >
        <Sign n="open" />
        <span>{name}</span>
        {count !== undefined && <span className={'lu-count' + (bad ? ' is-bad' : '')}>{count}</span>}
      </button>
      {on && <div className="lu-group-body">{children}</div>}
    </section>
  )
}
/** `side` = groups of another room are remembered apart from these. */
export const Groups = ({ of, side = 'side' }: { of: Inside; side?: string }) =>
  inOrder(of).map(({ id, inside, ...head }) => (
    <Group key={id} {...head} id={`${side}/${id}`}>
      {inside}
    </Group>
  ))
/** Several that have something to say about the same thing: what is in the same group stands under each other. */
export function joined(...all: Inside[]): Inside {
  const out: Inside = {}
  for (const of of all)
    for (const [id] of GROUPS) {
      const now = of[id],
        was = out[id]
      if (now)
        out[id] = was
          ? {
              ...was,
              ...now,
              count: now.count ?? was.count,
              inside: (
                <>
                  {was.inside}
                  {now.inside}
                </>
              ),
            }
          : now
    }
  return out
}
export const Sub = ({ children }: { children: ReactNode }) => <h4 className="lu-sub">{children}</h4>
/** A name, and its value or its control. */
export const Row = ({
  name,
  children,
  changed,
}: {
  name: string
  children: ReactNode
  changed?: boolean
}) => (
  <div className={'lu-row' + (changed ? ' is-changed' : '')}>
    <span>{name}</span>
    {typeof children === 'string' || typeof children === 'number' ? <span>{children}</span> : children}
  </div>
)
