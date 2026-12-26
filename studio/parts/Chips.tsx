import { Btn } from './Btn'

type Choice<T> = {
  list: readonly (readonly [T, string])[]
  now?: T | null
  on: (v: T) => void
  /** A colour in front of the name. */
  dot?: (v: T) => string
}
/** A row of choices, as many as there are. */
export const Chips = <T extends string | number | boolean>({ list, now = null, on, dot }: Choice<T>) => (
  <div className="lu-chips">
    {list.map(([v, name]) => (
      <Btn key={String(v)} on={v === now} press={() => on(v)}>
        {dot && <i className="lu-dot" style={{ background: dot(v) }} />}
        {name}
      </Btn>
    ))}
  </div>
)
/** Two to seven short ones that belong together, as one piece. */
export const Seg = <T extends string | number | boolean>({ list, now = null, on }: Choice<T>) => (
  <div className="lu-seg">
    {list.map(([v, name]) => (
      <Btn key={String(v)} on={v === now} press={() => on(v)}>
        {name}
      </Btn>
    ))}
  </div>
)
/** Ids with their names, ready for `Chips`. */
export const named = <T extends string>(ids: Iterable<T>, name: (id: T) => string) =>
  Array.from(ids, (id) => [id, name(id)] as const)
export const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[]
