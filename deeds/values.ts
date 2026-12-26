/** The numbers, colours and switches of a game that live in JSON files, so that a person can move a slider and an AI can name a path. A value only
    ever becomes another of its own kind: nothing can be added, removed or turned into something else. */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { Project } from '../build/project'
import { flat, type Json } from '../studio/values'
import type { Deed } from './deed'

export const filesOf = (p: Project) => p.s.values ?? []
export const readValues = (p: Project) =>
  Object.fromEntries(filesOf(p).map((f) => [f, JSON.parse(readFileSync(p.at(f), 'utf8')) as Json]))

const kind = (v: Json) => (v === null ? 'nothing' : Array.isArray(v) ? 'list' : typeof v)
/** What does not fit about a new value, or nothing. */
export function misfit(was: Json, now: unknown): string | null {
  if (kind(was) !== kind(now as Json)) return `it is a ${kind(was)} and not a ${kind(now as Json)}`
  if (typeof now === 'number' && !Number.isFinite(now)) return 'it is no number'
  if (typeof was === 'string' && /^#[0-9a-f]{6}$/i.test(was) && !/^#[0-9a-f]{6}$/i.test(now as string))
    return 'a colour is written as #rrggbb'
  if (was !== null && typeof was === 'object') {
    const [a, b] = [was, now as object].map((o) => Object.keys(o).join())
    if (a !== b) return 'its names or its length would change: do that in the file'
    for (const k of Object.keys(was)) {
      const no = misfit((was as Record<string, Json>)[k], (now as Record<string, unknown>)[k])
      if (no) return `${k}: ${no}`
    }
  }
  return null
}
/** Files written a moment ago by ourselves: a page that shows them has these values already. */
export const own = new Map<string, number>()
export function setValue(p: Project, file: string, path: string, value: unknown) {
  if (!filesOf(p).includes(file))
    throw new Error(
      `"${file}" is not among the values in backlot.json: ${filesOf(p).join(', ') || 'there are none'}`,
    )
  const all = JSON.parse(readFileSync(p.at(file), 'utf8')) as Json,
    keys = path.split('.'),
    last = keys.pop()!
  let at = all
  for (const k of keys) {
    if (at === null || typeof at !== 'object' || !Object.hasOwn(at, k)) throw new Error(`there is no ${path}`)
    at = (at as Record<string, Json>)[k]
  }
  if (at === null || typeof at !== 'object' || !Object.hasOwn(at, last))
    throw new Error(`there is no ${path}`)
  const o = at as Record<string, Json>,
    was = o[last],
    no = misfit(was, value)
  if (no) throw new Error(`${path}: ${no}`)
  o[last] = value as Json
  own.set(p.at(file), Date.now())
  // first beside it, then over it, so nothing ever finds half a file
  writeFileSync(`${p.at(file)}.new`, JSON.stringify(all, null, 2) + '\n')
  renameSync(`${p.at(file)}.new`, p.at(file))
  return was
}
const values: Deed = {
  name: 'values',
  about: 'Every number, colour and switch of the game that can be set, with its path and what it is now.',
  asks: { word: { kind: 'string', about: 'Only paths with this word in them.' } },
  does: 'reads',
  run(p, { word = '' }) {
    const data = readValues(p)
    return {
      text:
        Object.entries(data)
          .flatMap(([f, v]) =>
            flat(v)
              .filter(([k]) => k.toLowerCase().includes((word as string).toLowerCase()))
              .map(([k, q]) => `${f} ${k} = ${JSON.stringify(q)}`),
          )
          .join('\n') || 'none: see "values" in backlot.json',
      data,
    }
  },
}
const set: Deed = {
  name: 'set_value',
  about: 'Sets one value of the game. The Studio and `backlot dev` show it at once.',
  asks: {
    path: { kind: 'string', must: true, about: 'Such as player.speed, from `values`.' },
    value: { kind: 'any', must: true, about: 'The new value, of the same kind as the old one.' },
    file: { kind: 'string', about: 'Which file, when there is more than one.' },
  },
  does: 'writes',
  run(p, { file = filesOf(p)[0] ?? '', path, value }) {
    const was = setValue(p, file as string, path as string, value)
    return { text: `${path}: ${JSON.stringify(was)} is now ${JSON.stringify(value)}` }
  },
}
export const VALUES = [values, set]
