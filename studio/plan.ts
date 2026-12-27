/** The plan of a game: every wish as a card that goes from left to right. Nothing but words and sorting here: used by deeds/ and by the page. */
import type { CommitKind } from './commits'

/** From the first thought to "good". A card that nobody wants any more is put aside, never thrown away: it holds what somebody said. */
export const COLUMNS = {
  ideas: 'Ideas',
  next: 'Next',
  doing: 'Doing',
  check: 'To check',
  done: 'Done',
} as const
export const ASIDE = 'aside'
export type Column = keyof typeof COLUMNS | typeof ASIDE
export const PLACES = [...(Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]), ASIDE] as const
export const placeName = (c: Column) => (c === ASIDE ? 'Put aside' : COLUMNS[c])

export type Who = 'person' | 'claude'
export type Point = { what: string; ok: boolean }
export type PlanNote = { at: string; by: Who; text: string }
export type PlanCard = {
  id: string
  title: string
  kind: CommitKind
  column: Column
  /** What the person said, letter by letter. Empty when the thought was not theirs. */ words: string
  at: string
  /** Things and moments such as `robot/run`, screens such as `screen:menu`. */ about: string[]
  /** It is done when all of these are true. */ points: Point[]
  notes: PlanNote[]
  /** What it became, as git calls it. */ commits: string[]
  /** What was put up for it, see deeds/review.ts. */ review?: string
}
/** As the page gets it. `rev` says how the card was when it was read: whoever changes it says it back, and is told when it is no longer so. */
export type SeenCard = PlanCard & { rev: string }

/** A line for the head of a card, out of what somebody said. */
export function titleOf(words: string) {
  const line = words
    .trim()
    .split(/\n|(?<=[.!?])\s/)[0]
    .trim()
  if (line.length <= 64) return line.replace(/[.,;:]$/, '')
  const cut = line.slice(0, 63)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 30 ? cut.lastIndexOf(' ') : 63)}…`
}
/** Every word that is looked for has to stand somewhere on the card. */
export function fits(c: PlanCard, find: string) {
  const all = [c.id, c.title, c.kind, c.words, ...c.about, ...c.points.map((q) => q.what)]
    .concat(
      c.notes.map((n) => n.text),
      c.commits,
    )
    .join('\n')
    .toLowerCase()
  return find
    .toLowerCase()
    .split(/\s+/)
    .every((w) => all.includes(w))
}
/** The cards with one of them taken out and put in again: in front of another, or behind the last of its column. */
export function moved<T extends PlanCard>(cards: readonly T[], id: string, to: Column, before?: string): T[] {
  const card = cards.find((c) => c.id === id)
  if (!card || before === id) return [...cards]
  const now = { ...card, column: to },
    rest = cards.filter((c) => c !== card),
    at = before
      ? rest.findIndex((c) => c.id === before && c.column === to)
      : rest.findLastIndex((c) => c.column === to) + 1
  // the first of its column, or in front of one that went away meanwhile: its place in the file stays
  if (at < 0 || (!before && !at)) return cards.map((c) => (c === card ? now : c))
  return [...rest.slice(0, at), now, ...rest.slice(at)]
}
