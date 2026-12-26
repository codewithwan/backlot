/** Pictures, sounds and models of the game: how large each one is, and what the engine cannot read. */
import { useEffect, useState } from 'react'
import { type File1, files } from '../client'
import { Badge, Empty } from '../parts/Btn'
import { Row } from '../parts/Groups'
import { List } from '../parts/List'
import type { RoomProps } from '../parts/Room'

const KIND: Record<string, string> = {
  ...{ png: 'Pictures', svg: 'Pictures', mp3: 'Sounds', glb: 'Models', wgsl: 'Splash' },
  ...{ jpg: 'Pictures', jpeg: 'Pictures', webp: 'Pictures', wav: 'Sounds', ogg: 'Sounds', gltf: 'Models' },
}
const end = (f: string) => f.split('.').at(-1)!.toLowerCase()
/** What to do about a kind the engine does not know. */
const BETTER: Record<string, string> = {
  ...{ jpg: 'PNG', jpeg: 'PNG', webp: 'PNG', wav: 'MP3', ogg: 'MP3', gltf: 'GLB' },
}
export const kb = (n: number) =>
  n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`

export function useFiles(): RoomProps {
  const [all, set] = useState<File1[]>([]),
    [now, go] = useState('')
  useEffect(() => {
    const read = () => void files().then(set, () => {})
    read()
    import.meta.hot?.on('backlot:changed', read)
    return () => import.meta.hot?.off('backlot:changed', read)
  }, [])
  const f = all.find((q) => q.path === now) ?? all[0],
    kind = f && end(f.path),
    items = all.map((q) => ({
      ...{ id: q.path, name: q.path.split('/').at(-1)!, group: KIND[end(q.path)] ?? 'Other' },
      ...{ note: kb(q.bytes), bad: !!BETTER[end(q.path)] },
    }))
  return {
    title: f ? f.path : 'Files',
    badge: `${all.length} ${all.length === 1 ? 'file' : 'files'}, ${kb(all.reduce((n, q) => n + q.bytes, 0))}`,
    left: <List name="files" search="Search" items={items} now={f?.path ?? ''} on={go} />,
    ...(f && {
      right: {
        what: {
          inside: (
            <>
              <Row name="Size">{kb(f.bytes)}</Row>
              <Row name="Changed">{new Date(f.at).toLocaleString('en-GB')}</Row>
              <Row name="In the game">{`/${f.path}`}</Row>
            </>
          ),
        },
        ...(BETTER[kind!] && {
          checks: {
            ...{ bad: true, count: 'look' },
            inside: <Badge how="bad">{`The engine reads ${BETTER[kind!]} here, not .${kind}`}</Badge>,
          },
        }),
      },
    }),
    children: (
      <div className="s-file">
        {!f && <Empty>Put pictures, sounds and models into the folder "public".</Empty>}
        {f && KIND[kind!] === 'Pictures' && <img src={`/${f.path}`} alt={f.path} />}
        {f && KIND[kind!] === 'Sounds' && <audio controls src={`/${f.path}`} />}
        {f && !['Pictures', 'Sounds'].includes(KIND[kind!]) && <Empty>{f.path}</Empty>}
      </div>
    ),
  }
}
