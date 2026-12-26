/** The right side is the same for whatever is chosen: these groups, in this order. A group with nothing in it is left out, none is ever
    somewhere else. */
export const GROUPS = [
  ['what', 'What it is'],
  ['variants', 'Variants'],
  ['moments', 'Moments'],
  ['motion', 'Motion'],
  ['light', 'Light and time'],
  ['sound', 'Sound'],
  ['numbers', 'Numbers'],
  ['checks', 'Checks'],
] as const
export type GroupId = (typeof GROUPS)[number][0]
export type Group<T> = {
  inside: T
  /** Stands at the end of the head: how many there are, or the verdict in a word. */
  count?: string | number
  bad?: boolean
  /** Closed until somebody opens it. */
  shut?: boolean
}
export type Groups<T> = Partial<Record<GroupId, Group<T>>>
/** Those that are there, in the order of the list. */
export const inOrder = <T>(of: Groups<T>) =>
  GROUPS.flatMap(([id, name]) => (of[id] ? [{ id, name, ...of[id] }] : []))
