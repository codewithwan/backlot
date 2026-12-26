/** What is set with a hand: a slider and a switch. How a slider behaves is written once, in lens/ui/slider.ts. */
import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react'
import { type Range, shareOf, slide } from '../../lens/ui/slider'

/** Colours of the bar, for choosing a colour. */
export function Slider({ label, bar, ...r }: Range & { label: string; bar?: string }) {
  const box = useRef<HTMLDivElement>(null),
    now = useRef<Range>(r)
  now.current = r
  useEffect(() => slide(box.current!, () => now.current), [])
  return (
    <div
      ref={box}
      className="lu-slider"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={r.min ?? 0}
      aria-valuemax={r.max ?? 1}
      aria-valuenow={r.v}
      style={{ '--k': shareOf(r), '--bar': bar } as CSSProperties}
    >
      <i />
    </div>
  )
}
/** A slider with its name and its number, as they stand in every group. */
export const Dial = ({
  name,
  says = (v) => v.toFixed(2),
  changed,
  bar,
  ...r
}: Range & { name: string; says?: (v: number) => string; changed?: boolean; bar?: string }) => (
  <div className={'lu-row' + (changed ? ' is-changed' : '')}>
    <span>{name}</span>
    <Slider label={name} bar={bar} {...r} />
    <output>{says(r.v)}</output>
  </div>
)
export const Toggle = ({
  on,
  set,
  label,
  children,
}: {
  on: boolean
  set: (on: boolean) => void
  children?: ReactNode
  /** The name, when there are no words next to it. */
  label?: string
}) => (
  <button
    type="button"
    role="switch"
    className="lu-toggle"
    aria-checked={on}
    aria-label={label}
    onClick={() => set(!on)}
  >
    {children && <span>{children}</span>}
    <i />
  </button>
)
