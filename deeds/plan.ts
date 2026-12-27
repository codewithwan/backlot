/** The plan: every wish of the person becomes a card before it is made, and says at any time where it stands. It is kept in `plan.json`. */
import { KINDS, type CommitKind } from '../studio/commits'
import { type Column, moved, type PlanCard, PLACES, placeName, type Point, type Who } from '../studio/plan'
import { addCard, findCard, inPlan, note, onCard, readPlan, seen, still } from './board'
import type { Deed } from './deed'
import { answered, readCards, type Verdict } from './review'
import { alone } from './shelf'

const kinds = Object.keys(KINDS) as CommitKind[],
  ABOUT =
    'What it is about: things and moments of the Studio such as robot/run, and screens such as screen:menu.',
  SEEN =
    'The `rev` of the card as it was read. If somebody changed it since, nothing happens and you are told.'
const list = (v: unknown) => ((v as string[] | undefined) ?? []).map((s) => s.trim()).filter(Boolean)
const day = (at: string) => at.slice(0, 16).replace('T', ' ')
const VERDICT: Record<Verdict, string> = { open: 'waits for the person', again: 'not yet', good: 'good' }

function tell(c: PlanCard, all: boolean, verdict?: Verdict) {
  const open = c.points.filter((q) => !q.ok).length,
    notes = all ? c.notes : c.notes.slice(-2),
    head = [c.kind, ...c.about, c.points.length && `${c.points.length - open} of ${c.points.length} points`]
  return [
    `  ${c.title} (${c.id}; ${head.filter(Boolean).join(', ')})`,
    c.words && (all || c.words !== c.title) && `    the person: ${all ? c.words : c.words.slice(0, 400)}`,
    ...c.points.map((q) => `    [${q.ok ? 'x' : ' '}] ${q.what}`),
    ...notes.map((n) => `    ${day(n.at)}, ${n.by}: ${n.text}`),
    c.commits.length && `    commits: ${c.commits.join(', ')}`,
    verdict && `    put up as ${c.review}: ${VERDICT[verdict]}`,
  ]
    .filter(Boolean)
    .join('\n')
}
const read: Deed = {
  name: 'plan_read',
  about:
    'The plan: every wish of the person as a card, in the columns Doing, To check, Next and Ideas, with their own words. Read it before you begin. What stands under Doing is finished first, then the first card of Next.',
  asks: {
    id: { kind: 'string', about: 'Only this card, with everything on it.' },
    all: { kind: 'boolean', about: 'Also what is done and what was put aside.' },
  },
  does: 'reads',
  run(p, { id, all }) {
    const cards = readPlan(p),
      put = readCards(p),
      said = (c: PlanCard, whole: boolean) => tell(c, whole, put.find((r) => r.id === c.review)?.state)
    if (id) {
      const c = findCard(cards, id)
      return { text: `${placeName(c.column)}\n${said(c, true)}`, data: [seen(c)] }
    }
    const order: Column[] = ['doing', 'check', 'next', 'ideas', ...(all ? (['done', 'aside'] as const) : [])],
      rest = all ? 0 : cards.filter((c) => !order.includes(c.column)).length
    return {
      text:
        order
          .map((k) => [k, cards.filter((c) => c.column === k)] as const)
          .filter(([, l]) => l.length)
          .map(([k, l]) => `${placeName(k)}\n${l.map((c) => said(c, false)).join('\n')}`)
          .concat(rest ? [`${rest} done or put aside: \`all\` shows them`] : [])
          .join('\n') || 'the plan is empty: write down what the person wants with plan_add',
      data: cards.map(seen),
    }
  },
}
const add: Deed = {
  name: 'plan_add',
  about:
    'Writes a wish into the plan before anything is made. `words` is what the person said, letter by letter, in their language: do not tidy it, unless CLAUDE.md of the game asks for clean words in one language, as a public game does. Several wishes in one message become several cards, each with the words that belong to it.',
  asks: {
    words: { kind: 'string', about: 'What the person said. Leave it out when the thought is your own.' },
    title: { kind: 'string', about: 'A few words. Without it: the first sentence of the words.' },
    kind: { kind: 'string', one: kinds, about: 'As for a commit; feat without it.' },
    column: {
      ...{ kind: 'string', one: ['ideas', 'next', 'doing'] },
      about: 'Where it begins: `ideas` for a thought (so it is without this), `next` for what was asked for.',
    },
    about: { kind: 'strings', about: ABOUT },
    points: {
      kind: 'strings',
      about: 'It is done when these are true, each one something that can be seen.',
    },
  },
  does: 'writes',
  run(p, { words, title, kind, column, about, points }) {
    if (!`${words ?? ''}${title ?? ''}`.trim()) throw new Error('plan_add needs "words" or a "title"')
    const c = addCard(p, {
      ...{ title: title as string, kind: (kind as CommitKind) ?? 'feat' },
      ...{ column: (column as Column) ?? 'ideas', words: (words as string) ?? '' },
      ...{ about: list(about), points: list(points).map((what) => ({ what, ok: false })) },
    })
    return { text: `"${c.title}" stands in the plan under ${placeName(c.column)}: ${c.id}`, data: c }
  },
}
/** Whether something is good, and whether it is wanted at all, is for the person to say. */
function refuse(c: PlanCard, to: Column, by: Who, verdict?: Verdict) {
  if (by === 'person' || c.column === to) return
  if (to === 'aside') throw new Error('only the person puts a wish aside: write a note why, and leave it')
  if (to !== 'done') return
  if (verdict ? verdict !== 'good' : c.column === 'check')
    throw new Error(
      `"${c.title}" ${verdict === 'again' ? 'was called "not yet"' : 'waits for the person'}: it goes to Done by itself when they press Good in the Studio`,
    )
}
const move: Deed = {
  name: 'plan_move',
  about:
    'Puts a card into another column: `doing` when you begin with it. To check and Done come by themselves, with review_show and with what the person says to it. Straight to `done` goes only what the person cannot see, hear or feel.',
  asks: {
    id: { kind: 'string', must: true, about: 'Of the card, from plan_read.' },
    to: { kind: 'string', must: true, one: PLACES, about: 'The column.' },
    before: { kind: 'string', about: 'The id of the card it stands in front of. Without it: the last.' },
    seen: { kind: 'string', about: SEEN },
  },
  does: 'writes',
  run(p, { id, to, before, seen: rev }, _, by) {
    const column = to as Column
    return alone(p, () => {
      const c = findCard(readPlan(p), id),
        put = readCards(p).find((r) => r.id === c.review)
      still(c, rev)
      refuse(c, column, by, put?.state)
      inPlan(p, (cards) => moved(cards, c.id, column, before as string))
      // done is done: it does not go on waiting in the room Check
      if (column === 'done' && put && put.state !== 'good') answered(p, put.id, 'good')
      return { text: `"${c.title}" stands under ${placeName(column)}`, data: seen(findCard(readPlan(p), id)) }
    })
  },
}
function ticked(points: Point[], which: string[], ok: boolean) {
  for (const w of which)
    if (!points.some((q, i) => q.what === w || `${i + 1}` === w))
      throw new Error(`no point "${w}": ${points.map((q, i) => `${i + 1} ${q.what}`).join(', ') || 'none'}`)
  return points.map((q, i) => (which.includes(q.what) || which.includes(`${i + 1}`) ? { ...q, ok } : q))
}
const write: Deed = {
  name: 'plan_note',
  about:
    'Writes something down on a card: a note, a point that is true now, the commits it became. Nothing that stood there is lost, so it can be done at any time.',
  asks: {
    id: { kind: 'string', must: true, about: 'Of the card.' },
    text: { kind: 'string', about: 'What was found out or decided, and why.' },
    tick: { kind: 'strings', about: 'Points that are true now: their words, or their numbers from 1.' },
    untick: { kind: 'strings', about: 'Points that are not true after all.' },
    commits: { kind: 'strings', about: 'As git calls them. git_commit does it by itself with `card`.' },
  },
  does: 'writes',
  run(p, { id, text, tick, untick, commits }, _, by) {
    const words = ((text as string) ?? '').trim(),
      now = [list(tick), list(untick), list(commits)] as const
    if (!words && !now.some((l) => l.length))
      throw new Error('plan_note needs a "text", a "tick", an "untick" or "commits"')
    const c = onCard(p, id, (c) => ({
      ...c,
      points: ticked(ticked(c.points, now[0], true), now[1], false),
      notes: words ? [...c.notes, note(by, words)] : c.notes,
      commits: [...new Set([...c.commits, ...now[2]])],
    }))
    return { text: `Written down on "${c.title}".`, data: c }
  },
}
const edit: Deed = {
  name: 'plan_edit',
  about:
    'Changes what a card is: its title, kind, what it is about, its points. The words of the person are not yours to change; a note says what you make of them.',
  asks: {
    id: { kind: 'string', must: true, about: 'Of the card.' },
    title: { kind: 'string', about: 'A few words.' },
    kind: { kind: 'string', one: kinds, about: 'As for a commit.' },
    about: { kind: 'strings', about: `${ABOUT} All of them, in place of those before.` },
    points: {
      kind: 'strings',
      about: 'All of them, in place of those before. What was ticked stays ticked.',
    },
    words: { kind: 'string', about: 'Only the person: what they want, said anew.' },
    seen: { kind: 'string', about: SEEN },
  },
  does: 'writes',
  run(p, { id, title, kind, about, points, words, seen: rev }, _, by) {
    if (words !== undefined && by !== 'person')
      throw new Error('the words of the person stay as they were said: use plan_note')
    const c = onCard(
      p,
      id,
      (c) => {
        const said = (words as string) ?? c.words,
          // what somebody said once is never gone
          before = c.words && said !== c.words ? [note('person', `Said before: ${c.words}`)] : []
        return {
          ...c,
          ...{
            title: (title as string)?.trim() || c.title,
            kind: (kind as CommitKind) ?? c.kind,
            words: said,
          },
          about: about ? list(about) : c.about,
          points: points
            ? list(points).map((what) => ({ what, ok: !!c.points.find((q) => q.what === what)?.ok }))
            : c.points,
          notes: [...c.notes, ...before],
        }
      },
      rev,
    )
    return { text: `"${c.title}" is changed.`, data: c }
  },
}
export const PLAN = [read, add, move, write, edit]
