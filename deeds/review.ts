/** What waits for the eyes of a person. An AI puts something up, the person looks at it in the Studio (room Check) and says "good" or "not yet";
    the AI reads that. It is kept in `review.json` of the game, so git remembers it too. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Project } from '../build/project'
import type { Deed } from './deed'

export type Verdict = 'open' | 'good' | 'again'
export type Card = {
  id: string
  title: string
  /** What to look at, in a sentence or two. */ note: string
  /** `robot/run` = a thing and its moment, `play` = the game, or a PNG. */ look: string[]
  state: Verdict
  /** What the person said last. */ words: string
  /** When it was put up, and when something was said. */ at: string
  said?: string
  /** A person began it, not an AI. */ asked?: boolean
  /** Earlier rounds. */ before?: { state: Verdict; words: string; said: string }[]
}
/** Good ones are forgotten after so many, the newest stay. */
const MOST = 60
const file = (p: Project) => p.at('review.json')
export const readCards = (p: Project): Card[] =>
  existsSync(file(p)) ? (JSON.parse(readFileSync(file(p), 'utf8')) as Card[]) : []
function write(p: Project, cards: Card[]) {
  const good = cards.filter((c) => c.state === 'good').slice(0, MOST),
    kept = cards.filter((c) => c.state !== 'good' || good.includes(c))
  writeFileSync(`${file(p)}.new`, JSON.stringify(kept, null, 2) + '\n')
  renameSync(`${file(p)}.new`, file(p))
}
const now = () => new Date().toISOString()
function newId(title: string, cards: Card[]) {
  const plain =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'look'
  let id = plain
  for (let n = 2; cards.some((c) => c.id === id); n++) id = `${plain}-${n}`
  return id
}
/** A picture may be made anew at any time: the one that was shown is kept beside it. */
function hold(p: Project, id: string, look: string[]) {
  return look.map((l, i) => {
    if (l === 'play' || /^[\w:+-]+(\/[\w:+-]*)?$/.test(l)) return l
    const from = p.at(l),
      inside = !relative(p.root, from).startsWith('..')
    if (!l.endsWith('.png') || !inside || !existsSync(from))
      throw new Error(`"${l}" is no thing of the Studio, not "play", and no PNG of this game`)
    const dir = join(p.out, 'review'),
      to = join(dir, `${id}-${i + 1}-${Date.now()}.png`)
    mkdirSync(dir, { recursive: true })
    copyFileSync(from, to)
    return relative(p.root, to).split(sep).join('/')
  })
}
const find = (cards: Card[], id: unknown) => {
  const c = cards.find((c) => c.id === id)
  if (!c)
    throw new Error(
      `nothing was put up as "${id}": ${cards.map((c) => c.id).join(', ') || 'there is nothing'}`,
    )
  return c
}
const show: Deed = {
  name: 'review_show',
  about:
    'Puts something up for the person to look at, in the room Check of the Studio: after everything that can be seen, heard or felt. Say in `note` what to look at. With the `id` of an earlier one it is put up again after a change.',
  asks: {
    title: { kind: 'string', about: 'What it is, in a few words. Needed for a new one.' },
    note: { kind: 'string', about: 'What changed and what to look at, in a sentence or two.' },
    look: {
      kind: 'strings',
      about:
        'What is shown: a thing and its moment such as robot/run, `play` for the game itself, or a PNG of this game.',
    },
    id: { kind: 'string', about: 'Of an earlier one that is shown again.' },
  },
  does: 'writes',
  run(p, { title, note, look, id }) {
    const cards = readCards(p)
    if (!id && !title) throw new Error('review_show needs a "title"')
    const had = id ? find(cards, id) : null,
      key = had?.id ?? newId(title as string, cards),
      before =
        had && had.state !== 'open' ? [{ state: had.state, words: had.words, said: had.said ?? had.at }] : [],
      card: Card = {
        id: key,
        title: (title as string) ?? had!.title,
        note: (note as string) ?? '',
        look: look ? hold(p, key, look as string[]) : (had?.look ?? ['play']),
        ...{ state: 'open', words: '', at: now() },
        ...(had?.asked && { asked: true }),
        ...((before.length || had?.before) && { before: [...before, ...(had?.before ?? [])].slice(0, 9) }),
      }
    write(p, [card, ...cards.filter((c) => c.id !== key)])
    return { text: `"${card.title}" waits in the Studio: /studio#check/${key}`, data: card }
  },
}
const WORDS: Record<Verdict, string> = { again: 'not yet', open: 'not looked at', good: 'good' }
const list: Deed = {
  name: 'review_read',
  about:
    'What the person said about everything that was put up: first what is not right yet, with their words, then what still waits. Read it before you begin to work, and do what stands there.',
  asks: { all: { kind: 'boolean', about: 'Also what was found good.' } },
  does: 'reads',
  run(p, { all }) {
    const cards = readCards(p),
      order: Verdict[] = all ? ['again', 'open', 'good'] : ['again', 'open'],
      shown = order.flatMap((s) => cards.filter((c) => c.state === s)),
      good = cards.filter((c) => c.state === 'good').length
    return {
      text:
        shown
          .map((c) =>
            [
              `${WORDS[c.state]}: ${c.title} (${c.id}; ${c.look.join(', ')})`,
              c.words && `  the person: ${c.words}`,
              ...(c.before ?? []).filter((b) => b.words).map((b) => `  earlier: ${b.words}`),
            ]
              .filter(Boolean)
              .join('\n'),
          )
          .concat(all || !good ? [] : [`${good} found good`])
          .join('\n') || 'nothing was put up yet',
      data: cards,
    }
  },
}
const say: Deed = {
  name: 'review_say',
  about:
    'The verdict of the person, from the Studio. Without an id it is a remark of their own about something.',
  asks: {
    id: { kind: 'string', about: 'Which one.' },
    state: { kind: 'string', must: true, one: ['good', 'again', 'open'], about: 'Good, or not yet.' },
    words: { kind: 'string', about: 'What is not right.' },
    title: { kind: 'string', about: 'For a remark without an id.' },
    look: { kind: 'strings', about: 'For a remark: the thing it is about.' },
  },
  ...{ does: 'writes', person: true },
  run(p, { id, state, words = '', title, look }) {
    const cards = readCards(p)
    if (!id) {
      const c: Card = {
        ...{
          id: newId((title as string) || 'remark', cards),
          title: (title as string) || 'A remark',
          note: '',
        },
        ...{ look: hold(p, 'remark', (look as string[]) ?? ['play']), state: state as Verdict },
        ...{ words: words as string, at: now(), said: now(), asked: true },
      }
      write(p, [c, ...cards])
      return { text: 'Noted. Claude reads it before the next piece of work.', data: c }
    }
    const c = find(cards, id)
    Object.assign(c, { state, words, said: now() })
    write(p, cards)
    return { text: state === 'good' ? `"${c.title}" is good.` : `Noted for "${c.title}".`, data: c }
  },
}
export const REVIEW = [show, list, say]
