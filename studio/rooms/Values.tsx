/** Every number, colour and switch of the game's JSON files. A slider changes the game on the page at once, and the file a moment later: git shows it. */
import { useRef, useState } from 'react'
import { flat, type Json } from '../values'
import { act } from '../client'
import { Btn, Note } from '../parts/Btn'
import { Colour } from '../parts/Colour'
import { Dial, Toggle } from '../parts/Dials'
import { Row, Sub } from '../parts/Groups'
import { TextBox } from '../parts/Text'

type Tree = Record<string, Json>
/** The place a path leads to, and the last name of it. */
function find(all: Json, path: string): [Tree, string] {
  const keys = path.split('.'),
    last = keys.pop()!
  return [keys.reduce((o, k) => (o as Tree)[k] as Tree, all as Tree), last]
}
const words = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase())
    .replace(/[-_]/g, ' ')
/** A slider needs two ends: twice what it was, both ways when it was less than nothing. */
function ends(v: number) {
  const far = Math.max(1, Math.abs(v) * 2),
    whole = Number.isInteger(v) && Math.abs(v) >= 10
  return { min: v < 0 ? -far : 0, max: far, step: whole ? 1 : far / 200 }
}
type One = { path: string; v: Json; was: Json; put: (v: Json) => void }
function Control({ path, v, was, put }: One) {
  const name = words(path.split('.').at(-1)!),
    changed = v !== was
  if (typeof v === 'number') {
    const e = ends(was as number)
    return (
      <Dial
        {...{ name, v, changed, ...e }}
        says={(n) => String(+n.toFixed(e.step >= 1 ? 0 : 2))}
        on={(n) => put(+n.toFixed(4))}
      />
    )
  }
  if (typeof v === 'boolean')
    return (
      <Toggle on={v} set={put}>
        {name}
      </Toggle>
    )
  if (typeof v !== 'string') return null
  if (/^#[0-9a-f]{6}$/i.test(v)) return <Colour name={name} v={v} on={put} />
  return (
    <Row name={name} changed={changed}>
      <TextBox aria-label={name} value={v} onChange={(e) => put(e.target.value)} />
    </Row>
  )
}
export function Values({ all }: { all: Record<string, object> }) {
  const [, again] = useState(0),
    [wrong, say] = useState(''),
    // as it was when the Studio was opened
    first = useRef(structuredClone(all) as Record<string, Json>),
    wait = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const put = (file: string, path: string, v: Json) => {
    const [o, k] = find(all[file] as Json, path),
      key = `${file} ${path}`
    o[k] = v
    again((n) => n + 1)
    clearTimeout(wait.current.get(key))
    wait.current.set(
      key,
      setTimeout(() => {
        act('set_value', { file, path, value: v }).then(
          () => say(''),
          (e) => say(String(e.message)),
        )
      }, 200),
    )
  }
  const was = (file: string, path: string) => {
      const [o, k] = find(first.current[file], path)
      return o[k]
    },
    list = Object.entries(all).flatMap(([file, tree]) =>
      flat(tree as Json).map(([path, v]) => ({ file, path, v, was: was(file, path) })),
    ),
    changed = list.filter((q) => q.v !== q.was)
  let head = ''
  return (
    <>
      {list.map(({ file, path, ...q }) => {
        const group = path.includes('.') ? path.split('.').slice(0, -1).join('.') : '',
          fresh = group !== head
        head = group
        return (
          <div key={`${file} ${path}`} className="s-value">
            {fresh && group && <Sub>{words(group)}</Sub>}
            <Control path={path} {...q} put={(v) => put(file, path, v)} />
          </div>
        )
      })}
      {changed.length > 0 && (
        <Btn wide press={() => changed.forEach((q) => put(q.file, q.path, q.was))}>
          {`Put ${changed.length} back`}
        </Btn>
      )}
      {wrong && <Note role="status">{wrong}</Note>}
    </>
  )
}
