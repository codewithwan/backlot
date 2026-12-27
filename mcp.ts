/** Backlot for an AI, such as Claude: everything in deeds/ as tools of the Model Context Protocol, over standard input and output. A game brings a
    `.mcp.json` that starts it with `backlot mcp`, so nothing has to be set up. Only words that belong to the protocol may go to standard output. */
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { findRoot, project, VERSION } from './build/project'
import { DEEDS, doIt } from './deeds/all'
import { type Deed, schema, type Words } from './deeds/deed'

type Call = { jsonrpc: '2.0'; id?: number | string; method: string; params?: Words }
/** Verdicts of a person are not for an AI to give. */
export const TOOLS = DEEDS.filter((d) => !d.person)
/** Those we know, newest first. */
const SPOKEN = ['2025-06-18', '2025-03-26', '2024-11-05']
const HOW = `This is Backlot, the engine and Studio this 3D game is made with. The person looks and judges, you do everything else. Begin with \`plan_read\` and \`review_read\`: what they want, and what they said about your last work. Every wish of the person becomes a card with \`plan_add\`, in their own words, before you make it; \`plan_move\` it to doing when you begin. To see the game use \`look\` (the real engine, can press buttons and hold keys); to see one thing or an animation use \`things\` and then \`film\`. Always look at a picture after you changed something that can be seen. Before you say something works, run \`check\`; then put what can be seen, heard or felt up with \`review_show\` and the \`card\` it belongs to, so the person finds it in the Studio. Numbers and colours are changed with \`set_value\`, not by editing the file. \`git_push\` sends work to others: ask the person first.`

export const tool = (d: Deed) => ({
  name: d.name,
  description: d.about,
  inputSchema: schema(d),
  annotations: {
    readOnlyHint: d.does === 'reads',
    destructiveHint: false,
    openWorldHint: d.does === 'sends',
  },
})
/** Everything the console writes would be taken for an answer. */
const quiet = () => {
  for (const k of ['log', 'info', 'debug'] as const) console[k] = console.error
}
async function use(params: Words, root: string) {
  const words = (text: string, isError: boolean) => ({
    content: [{ type: 'text', text }] as object[],
    isError,
  })
  try {
    const r = await doIt(project(root), params.name as string, (params.arguments ?? {}) as Words),
      out = words(r.text, !!r.bad)
    if (r.picture)
      out.content.push({
        type: 'image',
        mimeType: 'image/png',
        data: readFileSync(r.picture).toString('base64'),
      })
    return out
  } catch (e) {
    // the AI reads what was wrong and tries again
    return words(e instanceof Error ? e.message : String(e), true)
  }
}
/** The answer to one message, or nothing when none is wanted. */
export async function answer(m: Call, root: string): Promise<object | null> {
  const good = (result: object) => ({ jsonrpc: '2.0', id: m.id, result }),
    bad = (code: number, message: string) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } })
  if (m.id === undefined) return null
  if (m.method === 'initialize') {
    const want = m.params?.protocolVersion as string
    return good({
      protocolVersion: SPOKEN.includes(want) ? want : SPOKEN[0],
      capabilities: { tools: {} },
      serverInfo: { name: 'backlot', version: VERSION },
      instructions: HOW,
    })
  }
  if (m.method === 'ping') return good({})
  if (m.method === 'tools/list') return good({ tools: TOOLS.map(tool) })
  if (m.method === 'tools/call')
    return TOOLS.some((d) => d.name === m.params?.name)
      ? good(await use(m.params!, root))
      : bad(-32602, `no tool "${m.params?.name}"`)
  return bad(-32601, `"${m.method}" is not known here`)
}
export function serve(root = findRoot() ?? process.cwd()) {
  quiet()
  const say = (o: object) => process.stdout.write(JSON.stringify(o) + '\n')
  // one after the other: two builds at the same time would write over each other
  let line: Promise<unknown> = Promise.resolve()
  createInterface({ input: process.stdin })
    .on('line', (text) => {
      if (!text.trim()) return
      let m: Call
      try {
        m = JSON.parse(text)
      } catch {
        return say({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'that is no JSON' } })
      }
      const go = () => answer(m, root).then((a) => a && say(a))
      if (m.method === 'tools/call') line = line.then(go, go)
      else void go()
    })
    .on('close', () => void line.then(() => process.exit(0)))
}
