/** Lists that a game keeps as JSON beside its code, and that two may write at the same time: the Studio for the person, and an AI. Whoever writes
    reads first, and nobody else gets in between. */
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Project } from '../build/project'

/** Older than this, it was left behind by a program that died. */
const STALE = 5000,
  WAIT = 4000
export function readList<T>(p: Project, name: string): T[] {
  let text = ''
  try {
    text = readFileSync(p.at(name), 'utf8')
  } catch {
    return []
  }
  try {
    const all = JSON.parse(text)
    if (Array.isArray(all)) return all as T[]
  } catch {
    /* said below */
  }
  // never taken for an empty one: the next writing would lose everything in it
  throw new Error(`${name} cannot be read as a list: look into the file, git has the last good one`)
}
/** One line for every value, so that git shows what changed. */
export function writeList(p: Project, name: string, all: readonly unknown[]) {
  const to = p.at(name)
  writeFileSync(`${to}.new`, JSON.stringify(all, null, 2) + '\n')
  renameSync(`${to}.new`, to)
}
let mine = 0
/** Alone with the lists of this game for as long as `act` takes. It must not wait for anything. */
export function alone<T>(p: Project, act: () => T): T {
  const lock = join(p.out, 'lists.lock'),
    until = Date.now() + WAIT
  if (!mine) {
    mkdirSync(p.out, { recursive: true })
    for (;;) {
      try {
        mkdirSync(lock)
        break
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      }
      const at = statSync(lock, { throwIfNoEntry: false })?.mtimeMs
      if (at && Date.now() - at > STALE) rmSync(lock, { recursive: true, force: true })
      else if (Date.now() > until) throw new Error('somebody else is writing just now: try it again')
      else Bun.sleepSync(8)
    }
  }
  mine++
  try {
    return act()
  } finally {
    if (!--mine) rmSync(lock, { recursive: true, force: true })
  }
}
/** A name for the address: small letters, digits and dashes, and no other has it. */
export function freeId(title: string, taken: (id: string) => boolean, without = 'look') {
  const plain =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
      .replace(/-$/, '') || without
  let id = plain
  for (let n = 2; taken(id); n++) id = `${plain}-${n}`
  return id
}
