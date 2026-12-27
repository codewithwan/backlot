/** The Studio asks its server to do something: everything in deeds/, by name. One slow thing at a time, and it goes on when the room is left. */
import { useSyncExternalStore } from 'react'
import type { Answer, Words } from '../deeds/deed'

/** Put into the page by our own server. A page from elsewhere does not know it, and is refused. */
const TOKEN = () => document.querySelector<HTMLMetaElement>('meta[name="backlot"]')?.content ?? ''

/** The page is always new, its server is as old as its start. */
const OLD = 'This Studio was started before it knew this. Stop it, and start it again: bun run studio'

const why = (said: string) => new Error(/^nothing here is called/.test(said) ? OLD : said)

export async function act(name: string, q: Words = {}, say?: (line: string) => void): Promise<Answer> {
  const r = await fetch('/__backlot/do', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-backlot': TOKEN() },
    body: JSON.stringify({ name, q }),
  })
  if (!r.ok || !r.body) throw why((await r.text()) || `the Studio's server answered ${r.status}`)
  const text = new TextDecoder(),
    from = r.body.getReader()
  let rest = '',
    done: { answer?: Answer; error?: string } | null = null
  for (let part = await from.read(); !part.done; part = await from.read()) {
    const lines = (rest + text.decode(part.value, { stream: true })).split('\n')
    rest = lines.pop()!
    for (const l of lines.filter(Boolean)) {
      const m = JSON.parse(l)
      if (typeof m.say === 'string') say?.(m.say)
      else done = m
    }
  }
  if (!done) throw new Error('the server stopped half way')
  if (done.error !== undefined || !done.answer) throw why(done.error ?? 'the server gave no answer')
  return done.answer
}
export type Job = {
  name: string
  on: boolean
  bad: boolean
  lines: string[]
  /** A picture that came out of it, as an address. */ picture: string | null
}
let job: Job = { name: '', on: false, bad: false, lines: [], picture: null }
const all = new Set<() => void>()
const put = (j: Partial<Job>) => {
  job = { ...job, ...j }
  for (const f of all) f()
}
export const useJob = () =>
  useSyncExternalStore(
    (f) => {
      all.add(f)
      return () => void all.delete(f)
    },
    () => job,
  )
/** Something slow, whose words are shown while it works. Gives back whether it went well. */
export async function begin(name: string, q: Words = {}): Promise<boolean> {
  if (job.on) return false
  put({ name, on: true, bad: false, lines: [], picture: null })
  try {
    const a = await act(name, q, (l) => put({ lines: [...job.lines, l].slice(-400) }))
    put({
      ...{ on: false, bad: !!a.bad, lines: [...job.lines, ...a.text.split('\n')].slice(-400) },
      picture: a.picture ? `/__backlot/picture?file=${encodeURIComponent(a.picture)}&at=${Date.now()}` : null,
    })
    return !a.bad
  } catch (e) {
    put({ on: false, bad: true, lines: [...job.lines, String(e instanceof Error ? e.message : e)] })
    return false
  }
}
export type File1 = { path: string; bytes: number; at: number }
export const files = () => fetch('/__backlot/files').then((r) => r.json() as Promise<File1[]>)
