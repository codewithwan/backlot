/** Reads style sheets into plain lists, once, when the game is packed. The engine never sees a line of CSS. */
export type Part = {
  tag: string
  id: string
  cls: string[]
  attr: [name: string, value: string | null][]
  /** What it has to be: hover, not, has ... with the selectors or numbers in its brackets. */
  is: [name: string, inside: Selector[] | null, step?: [every: number, from: number]][]
}
/** Parts from left to right, and how each is tied to the one before: ' ' anywhere inside, '>' directly inside, '+' next, '~' after. */
export type Selector = { parts: Part[]; ties: string[]; weight: number; of: string }
export type Set = [name: string, value: string, important: 0 | 1]
export type Rule = { on: Selector[]; set: Set[]; when: string | null }
export type Frames = [at: number, set: Set[]][]
export type Sheet = { rules: Rule[]; frames: Record<string, Frames> }

/** Splits at `by`, but not inside brackets or quotes. */
export function split(text: string, by: string) {
  const out: string[] = []
  let deep = 0,
    quote = '',
    from = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) quote = c === quote ? '' : quote
    else if (c === '"' || c === "'") quote = c
    else if (c === '(' || c === '[') deep++
    else if (c === ')' || c === ']') deep--
    else if (!deep && (by === ' ' ? /\s/.test(c) : c === by)) {
      out.push(text.slice(from, i))
      from = i + 1
    }
  }
  out.push(text.slice(from))
  return out.map((s) => s.trim()).filter(Boolean)
}
/** The end of the brackets that open at `at`. */
function close(text: string, at: number, open: string, shut: string) {
  let deep = 0
  for (let i = at; i < text.length; i++)
    if (text[i] === open) deep++
    else if (text[i] === shut && !--deep) return i
  throw new Error(`no end: ${text.slice(at, at + 40)}`)
}

/** "2n + 1", "odd", "3" as [every, from]. */
function step(v: string): [number, number] {
  const q = v.replace(/\s/g, '')
  if (q === 'odd') return [2, 1]
  if (q === 'even') return [2, 0]
  const m = /^([+-]?\d*)n([+-]\d+)?$/.exec(q)
  if (!m) return [0, +q]
  return [m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1], +(m[2] ?? 0)]
}
const ONCE = ['before', 'after', 'placeholder', 'selection']
function part(text: string): { part: Part; weight: number; of: string } {
  const p: Part = { tag: '', id: '', cls: [], attr: [], is: [] }
  let weight = 0,
    of = '',
    i = 0
  while (i < text.length) {
    const c = text[i]
    if (c === '[') {
      const to = close(text, i, '[', ']'),
        [k, v] = text.slice(i + 1, to).split('=')
      p.attr.push([k.trim(), v === undefined ? null : v.trim().replace(/^['"]|['"]$/g, '')])
      weight += 100
      i = to + 1
      continue
    }
    const m = /^(::?|[.#])?([\w-]+|\*)/.exec(text.slice(i))
    if (!m) throw new Error(`cannot read the selector ${text}`)
    i += m[0].length
    const [, kind, name] = m
    if (kind === '.') (p.cls.push(name), (weight += 100))
    else if (kind === '#') ((p.id = name), (weight += 10000))
    else if (!kind) (name !== '*' && (p.tag = name), (weight += name === '*' ? 0 : 1))
    else if (kind === '::' || ONCE.includes(name)) ((of = name), (weight += 1))
    else {
      let inside: Selector[] | null = null,
        every: [number, number] | undefined
      if (text[i] === '(') {
        const to = close(text, i, '(', ')'),
          arg = text.slice(i + 1, to)
        if (name.startsWith('nth')) every = step(arg)
        else inside = selectors(arg)
        i = to + 1
      }
      weight += inside && name !== 'where' ? Math.max(...inside.map((s) => s.weight)) : 100
      p.is.push(every ? [name, inside, every] : [name, inside])
    }
  }
  return { part: p, weight, of }
}
export function selectors(text: string): Selector[] {
  return split(text, ',').map((one) => {
    const s: Selector = { parts: [], ties: [], weight: 0, of: '' }
    let tie = ' '
    for (const w of split(one.replace(/([>+~])(?![^(]*\))/g, ' $1 '), ' ')) {
      if (w === '>' || w === '+' || w === '~') {
        tie = w
        continue
      }
      const q = part(w)
      s.parts.push(q.part)
      s.ties.push(tie)
      s.weight += q.weight
      s.of = q.of
      tie = ' '
    }
    return s
  })
}
function sets(body: string): Set[] {
  return split(body, ';').flatMap((d): Set[] => {
    const at = d.indexOf(':')
    if (at < 0) return []
    const raw = d.slice(at + 1).trim(),
      value = raw.replace(/\s*!important$/, '')
    return [[d.slice(0, at).trim(), value.replace(/\s+/g, ' '), value === raw ? 0 : 1]]
  })
}
function frames(body: string): Frames {
  const out: Frames = []
  for (let i = body.indexOf('{'); i >= 0; i = body.indexOf('{')) {
    const to = close(body, i, '{', '}')
    for (const at of split(body.slice(0, i), ','))
      out.push([at === 'from' ? 0 : at === 'to' ? 1 : parseFloat(at) / 100, sets(body.slice(i + 1, to))])
    body = body.slice(to + 1)
  }
  return out.sort((a, b) => a[0] - b[0])
}
export function read(
  text: string,
  into: Sheet = { rules: [], frames: {} },
  when: string | null = null,
): Sheet {
  let rest = text.replace(/\/\*[\s\S]*?\*\//g, '')
  for (;;) {
    rest = rest.trim()
    if (!rest) return into
    if (rest.startsWith('@import')) {
      rest = rest.slice(rest.indexOf(';') + 1)
      continue
    }
    const at = rest.indexOf('{'),
      to = close(rest, at, '{', '}'),
      head = rest.slice(0, at).trim().replace(/\s+/g, ' '),
      body = rest.slice(at + 1, to)
    rest = rest.slice(to + 1)
    if (head.startsWith('@keyframes')) into.frames[head.slice(11).trim()] = frames(body)
    else if (/^@(media|container)/.test(head)) {
      const c = head.replace(/^@(media|container)\s*([\w-]+\s+(?=\())?/, '').trim()
      read(body, into, when ? `${when} and ${c}` : c)
    } else if (!head.startsWith('@')) into.rules.push({ on: selectors(head), set: sets(body), when })
  }
}
