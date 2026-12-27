import { useState } from 'react'
import type { CommitKind } from '../commits'
import { Btn, Note } from '../parts/Btn'
import { Menu } from '../parts/Menu'
import { TextArea } from '../parts/Text'
import { type Column, placeName, type SeenCard, titleOf } from '../plan'
import { Kinds, type Run, Sheet } from './PlanCard'
import { useDraft } from './useDraft'

/** A wish is a sentence; everything else can wait. */
export function NewCard({ to, run, done, close }: NewProps) {
  const [words, set] = useDraft('new'),
    [kind, setKind] = useState<CommitKind>('feat'),
    [column, setColumn] = useState<Column>(to),
    [busy, setBusy] = useState(false)
  const send = async () => {
    if (!words.trim() || busy) return
    setBusy(true)
    const c = await run('plan_add', { words, kind, column })
    setBusy(false)
    if (!c) return
    set('')
    done(c)
  }
  return (
    <Sheet title="A new card" close={close}>
      <div className="s-note is-new">
        <TextArea
          autoFocus
          aria-label="What do you want?"
          placeholder="What do you want? In your own words, as you would say it."
          rows={6}
          value={words}
          onChange={(e) => set(e.target.value)}
        />
        {words.trim() && <Note>{`It will be called “${titleOf(words)}”`}</Note>}
        <div className="s-line">
          <Menu
            sign="down"
            label={`Stands under ${placeName(column)}`}
            list={() =>
              (['ideas', 'next', 'doing'] as const).map((k) => ({
                ...{ id: k, name: placeName(k), on: k === column },
                go: () => setColumn(k),
              }))
            }
          >
            {placeName(column)}
          </Menu>
          <Kinds now={kind} on={setKind} />
        </div>
        <Btn
          wide
          kind={words.trim() ? 'main' : undefined}
          off={!words.trim() || busy}
          press={() => void send()}
        >
          Add it to the plan
        </Btn>
      </div>
    </Sheet>
  )
}
type NewProps = { to: Column; run: Run; done: (c: SeenCard) => void; close: () => void }
