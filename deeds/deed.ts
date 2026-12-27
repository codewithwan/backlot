/** One thing that can be done with a game. The terminal, the Studio and an AI all go through the same list, so none of them can do something the
    others do differently. */
import type { Project } from '../build/project'
import type { Who } from '../studio/plan'

export type Kind = 'string' | 'number' | 'boolean' | 'strings' | 'any'
export type Ask = { kind: Kind; about: string; must?: boolean; one?: readonly string[] }
export type Answer = {
  /** For people and machines alike. */ text: string
  /** The same for a page that wants to show it. */ data?: unknown
  /** A PNG on the disk. */ picture?: string
  /** It was done, and what came out is not good: a test failed. */ bad?: boolean
}
export type Words = Record<string, unknown>
export type Deed = {
  name: string
  about: string
  asks: Record<string, Ask>
  /** `reads` changes nothing, `writes` changes files here, `sends` lets something leave this computer. */
  does: 'reads' | 'writes' | 'sends'
  /** Takes longer than a moment: the Studio shows what it says meanwhile. */ slow?: boolean
  /** Only a person may do it, in the Studio or the terminal: an AI is not offered it. */ person?: boolean
  /** `by` = who asks: the person has a say that an AI has not. */
  run: (p: Project, q: Words, say: (line: string) => void, by: Who) => Promise<Answer> | Answer
}
/** Looks at what was asked before anything happens. */
export function fit(d: Deed, q: Words): Words {
  const out: Words = {}
  for (const k of Object.keys(q)) if (!Object.hasOwn(d.asks, k)) throw new Error(`${d.name} knows no "${k}"`)
  for (const [k, a] of Object.entries(d.asks)) {
    const v = q[k]
    if (v === undefined || v === null || v === '') {
      if (a.must) throw new Error(`${d.name} needs "${k}": ${a.about}`)
      continue
    }
    const good =
      a.kind === 'any' ||
      (a.kind === 'strings' ? Array.isArray(v) && v.every((x) => typeof x === 'string') : typeof v === a.kind)
    if (!good) throw new Error(`"${k}" has to be ${a.kind === 'strings' ? 'a list of words' : `a ${a.kind}`}`)
    if (a.one && !a.one.includes(v as string)) throw new Error(`"${k}" is one of: ${a.one.join(', ')}`)
    out[k] = v
  }
  return out
}
/** The same as JSON Schema, for an AI. */
export function schema(d: Deed) {
  const one = ({ kind, about, one }: Ask) => ({
    ...(kind === 'strings'
      ? { type: 'array', items: { type: 'string' } }
      : kind === 'any'
        ? {}
        : { type: kind }),
    ...(one && { enum: one }),
    description: about,
  })
  return {
    type: 'object',
    properties: Object.fromEntries(Object.entries(d.asks).map(([k, a]) => [k, one(a)])),
    required: Object.entries(d.asks)
      .filter(([, a]) => a.must)
      .map(([k]) => k),
    additionalProperties: false,
  }
}
/** Runs a program in the folder of the game, never through a shell. Its lines are handed on while it works. */
export async function sh(cmd: string[], cwd: string, say?: (line: string) => void, stdin?: string) {
  const p = Bun.spawn(cmd, {
    ...{ cwd, stdout: 'pipe', stderr: 'pipe', stdin: stdin === undefined ? 'ignore' : new Blob([stdin]) },
    // nobody is there to answer a question
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', FORCE_COLOR: '0', NO_COLOR: '1' },
  })
  const hear = async (from: ReadableStream<Uint8Array>) => {
    const text = new TextDecoder()
    let all = '',
      rest = ''
    for await (const part of from) {
      const t = text.decode(part, { stream: true })
      all += t
      const lines = (rest + t).split('\n')
      rest = lines.pop()!
      if (say) lines.filter(Boolean).forEach(say)
    }
    if (say && rest) say(rest)
    return all
  }
  const [out, err] = await Promise.all([hear(p.stdout), hear(p.stderr)])
  return { out, err, code: await p.exited }
}
