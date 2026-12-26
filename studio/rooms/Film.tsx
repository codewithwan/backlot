/** Something frame by frame with the curve of its movement, or the sound files one by one. The panel is the kit in ../../lens. */
import { useContext, useEffect, useRef } from 'react'
import { openDoor } from '../../lens/page'
import { panel } from '../../lens/panel/panel'
import '../../lens/panel/panel.css'
import type { SoundFile } from '../../lens/target'
import type { Shown } from '../thing'
import { InRoom } from '../parts/Room'
import { Stage } from '../stage/stage'

type Props = {
  shown: Shown
  /** The sound files instead of a film. */ sounds?: boolean
  files: SoundFile[]
  first: { id: string; moment: string }
  put: (id: string, moment: string) => void
}
export default function Film({ shown, sounds = false, files, first, put }: Props) {
  const { project, list, now, go } = useContext(InRoom),
    at = useRef<HTMLDivElement>(null),
    told = useRef({ put, go })
  told.current = { put, go }
  useEffect(() => {
    const target = new Stage(project, shown, files),
      end = panel(at.current!, target, openDoor(target), {
        first: first.id ? first : undefined,
        chosen: (id, moment) => told.current.put(id, moment),
        top: {
          rooms: { now, list, go: (k) => told.current.go(k) },
          pages: { now: '', list: [], go: () => {} },
        },
        ...{ room: sounds ? 'sounds' : 'film', sounds },
        ...(!sounds && {
          other: { name: 'Live', here: 'Film', key: 'f', go: () => told.current.go('things') },
        }),
      })
    return () => {
      end()
      target.close()
    }
  }, [shown, sounds, files]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={at} />
}
