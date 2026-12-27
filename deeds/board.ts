/** The plan as it lies in `plan.json` of a game, and what everything else that is done with a game says to it. */
import type { Project } from '../build/project'
import {
  type Column,
  moved,
  type PlanCard,
  type PlanNote,
  type SeenCard,
  titleOf,
  type Who,
} from '../studio/plan'
import { alone, freeId, readList, writeList } from './shelf'

const FILE = 'plan.json'
const now = () => new Date().toISOString()
/** Whatever is missing, because somebody wrote the file by hand, is nothing. What we do not know is kept. */
const whole = (c: Partial<PlanCard>): PlanCard => ({
  ...{ id: '', title: '', kind: 'feat', column: 'ideas', words: '', at: '' },
  ...c,
  ...{ about: c.about ?? [], points: c.points ?? [], notes: c.notes ?? [], commits: c.commits ?? [] },
})
/** An empty list is no news to git. */
function plain(c: PlanCard) {
  const out: Record<string, unknown> = { ...c }
  for (const k of ['about', 'points', 'notes', 'commits', 'words', 'review'])
    if (!(out[k] as string | unknown[] | undefined)?.length) delete out[k]
  return out
}
export const readPlan = (p: Project) => readList<Partial<PlanCard>>(p, FILE).map(whole)
export const revOf = (c: PlanCard) => Bun.hash(JSON.stringify(plain(c))).toString(36)
export const seen = (c: PlanCard): SeenCard => ({ ...c, rev: revOf(c) })
export const note = (by: Who, text: string): PlanNote => ({ at: now(), by, text })

export function findCard(cards: readonly PlanCard[], id: unknown) {
  const c = cards.find((c) => c.id === id)
  if (!c)
    throw new Error(
      `the plan has no card "${id}": ${cards.map((c) => c.id).join(', ') || 'it is empty, plan_add makes one'}`,
    )
  return c
}
/** Changes the plan while nobody else can. */
export const inPlan = (p: Project, act: (cards: PlanCard[]) => PlanCard[]) =>
  alone(p, () => writeList(p, FILE, act(readPlan(p)).map(plain)))
/** `rev` = how the card was when whoever asks looked at it. */
export function still(c: PlanCard, rev: unknown) {
  if (rev && rev !== revOf(c))
    throw new Error(`"${c.title}" was changed by somebody else a moment ago. Look at it again, then do it.`)
}
/** Changes one card. */
export function onCard(p: Project, id: unknown, act: (c: PlanCard) => PlanCard, rev?: unknown): SeenCard {
  let out: PlanCard | null = null
  inPlan(p, (cards) => {
    const c = findCard(cards, id)
    still(c, rev)
    out = act(c)
    return cards.map((q) => (q === c ? out! : q))
  })
  return seen(out!)
}
type New = Partial<PlanCard> & { words?: string }
export function addCard(p: Project, q: New): SeenCard {
  const title = q.title?.trim() || titleOf(q.words ?? '')
  let c = whole({ ...q, title, at: now() })
  inPlan(p, (cards) => {
    c = { ...c, id: freeId(title, (id) => cards.some((o) => o.id === id), 'wish') }
    return [...cards, c]
  })
  return seen(c)
}
/** What was put up, or judged, moves the cards that belong to it. Gives back their titles. */
export function follow(p: Project, review: string, to: Column, by: Who, words = '') {
  const own = readPlan(p).filter((c) => c.review === review)
  if (own.length)
    inPlan(p, (cards) =>
      own.reduce((all, { id }) => {
        const c = findCard(all, id),
          next = words ? { ...c, notes: [...c.notes, note(by, words)] } : c,
          put = all.map((q) => (q === c ? next : q))
        // what is not right yet comes before anything new
        const before = to === 'doing' ? all.find((q) => q.column === to)?.id : undefined
        return c.column === to ? put : moved(put, id, to, before)
      }, cards),
    )
  return own.map((c) => c.title)
}
