/** The right side is the same for whatever is chosen: these groups, in this order. A group with nothing in it is left out, none is ever
    somewhere else. The third word: it begins closed, because it is not what somebody comes for. */
export const GROUPS = [
  ['moments', 'Moments', false],
  ['variants', 'Variants', false],
  ['wears', 'Wears', true],
  ['motion', 'Motion', true],
  ['light', 'Light and time', true],
  ['sound', 'Sound', false],
  ['numbers', 'Numbers', true],
  ['what', 'What it is', true],
  ['checks', 'Checks', false],
] as const
export type GroupId = (typeof GROUPS)[number][0]
export type Group<T> = {
  inside: T
  /** Stands at the end of the head: how many there are, or the verdict in a word. */
  count?: string | number
  bad?: boolean
  /** Closed until somebody opens it. Without a word, as it stands in the list. */
  shut?: boolean
}
export type Groups<T> = Partial<Record<GroupId, Group<T>>>
/** Those that are there, in the order of the list. When all of them would be closed the first one is open: a side with nothing on it is
    room lost. */
export function inOrder<T>(of: Groups<T>) {
  const all = GROUPS.flatMap(([id, name, shut]) => (of[id] ? [{ id, name, shut, ...of[id] }] : []))
  return all.every((g) => g.shut) ? all.map((g, i) => (i ? g : { ...g, shut: false })) : all
}
