/** A button with a few things to choose from. Arrows go through them, Escape closes it. */
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Say } from '../../lens/ui/parts'
import { btnName } from '../../lens/ui/parts'
import { Sign } from './Btn'
import { Pop } from './Pop'

export type Entry =
  { name: ReactNode; go: () => void; on?: boolean; off?: boolean; id: string } | { head: string }
function Entries({ list, close }: { list: readonly Entry[]; close: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const all = box.current!
    // it is placed first, and can only then have the focus
    requestAnimationFrame(() =>
      (all.querySelector<HTMLElement>('.is-on') ?? all.querySelector<HTMLElement>('button'))?.focus(),
    )
  }, [])
  const key = (e: KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')],
      at = all.indexOf(document.activeElement as HTMLElement),
      by = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (by) all[(at + by + all.length) % all.length]?.focus()
    else if (e.key !== 'Escape' && e.key !== 'Tab') return
    else close()
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <div ref={box} role="menu" className="s-menu" onKeyDown={key}>
      {list.map((q) =>
        'head' in q ? (
          <h4 key={q.head} className="lu-sub">
            {q.head}
          </h4>
        ) : (
          <button
            key={q.id}
            type="button"
            role="menuitem"
            className={`lu-item${q.on ? ' is-on' : ''}`}
            disabled={q.off}
            onClick={() => {
              close()
              q.go()
            }}
          >
            {q.name}
          </button>
        ),
      )}
    </div>
  )
}
type Props = Say & { children?: ReactNode; label?: string; list: () => readonly Entry[]; width?: number }
export function Menu({ children, label, list, width = 200, ...say }: Props) {
  const at = useRef<HTMLButtonElement>(null),
    [open, set] = useState(false),
    close = () => {
      set(false)
      at.current?.focus()
    }
  return (
    <>
      <button
        ref={at}
        type="button"
        className={btnName({ ...say, on: say.on || open }, !children)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label ?? (children ? undefined : say.tip)}
        data-lu-tip={open ? undefined : say.tip}
        onClick={() => set(!open)}
      >
        {children}
        {say.sign && <Sign n={say.sign} />}
      </button>
      {open && (
        <Pop at={at} wide={width} close={() => set(false)}>
          <Entries list={list()} close={close} />
        </Pop>
      )}
    </>
  )
}
