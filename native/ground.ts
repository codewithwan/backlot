/** The few things of a browser that code without a page still expects: a clock, timers, a place for messages.
    Has to be the first import of the game. */
import { native } from './engine'

type Wait = { id: number; at: number; every: number; f: () => void }
const waits: Wait[] = []
let ids = 0
const wait = (f: () => void, ms = 0, every = 0) => {
    waits.push({ id: ++ids, at: native.now() + ms, every, f })
    return ids
  },
  stop = (id: number) => {
    const i = waits.findIndex((w) => w.id === id)
    if (i >= 0) waits.splice(i, 1)
  },
  words = (a: unknown[]) =>
    a.map((x) =>
      x instanceof Error ? `${x}\n${x.stack}` : typeof x === 'string' ? x : (JSON.stringify(x) ?? String(x)),
    ),
  say = (...a: unknown[]) => native.log(...words(a)),
  /** Also written down in the player's own folder, see engine/src/tell.rs. */
  warn = (...a: unknown[]) => native.warn(...words(a))
/** Plain data only: what a game keeps. Nothing in it stays nothing, and is no word that cannot be read. */
function copy<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map(copy) as T
  return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, copy(q)])) as T
}

Object.assign(globalThis, {
  performance: { now: native.now },
  console: { log: say, warn, error: warn, info: say, debug: say },
  setTimeout: (f: () => void, ms?: number) => wait(f, ms),
  setInterval: (f: () => void, ms = 0) => wait(f, ms, Math.max(1, ms)),
  clearTimeout: stop,
  clearInterval: stop,
  structuredClone: copy,
})
/** Work to be done as soon as there is time, and what wants to be told before a picture. */
let soon: (() => void)[] = [],
  pictures: ((now: number) => void)[] = []
Object.assign(globalThis, {
  setImmediate: (f: () => void) => soon.push(f),
  requestAnimationFrame: (f: (now: number) => void) => pictures.push(f),
  cancelAnimationFrame: (n: number) => void (pictures[n - 1] = () => {}),
})
/** Lets everything run whose time has come. Once for every picture. */
export function timers() {
  const now = native.now()
  for (const w of waits.filter((q) => q.at <= now)) {
    if (w.every) w.at = now + w.every
    else stop(w.id)
    w.f()
  }
  const all = pictures
  pictures = []
  for (const f of all) f(now)
  // what is asked for while working waits for the next picture when this one has cost enough
  for (const start = native.now(); soon.length && native.now() - start < 6;) {
    const list = soon
    soon = []
    for (const f of list) f()
  }
}
