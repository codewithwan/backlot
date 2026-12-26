/** Buttons of the Studio, and the small things that stand between them. The look is that of lens/ui; these only give the same names. */
import type { ReactNode } from 'react'
import { btnName, type Say } from '../../lens/ui/parts'
import { type Sign as SignId, SIGNS } from '../../lens/ui/signs'

export const Sign = ({ n }: { n: SignId }) => (
  <svg viewBox="0 0 16 16" className="lu-sign" aria-hidden>
    <path d={SIGNS[n]} />
  </svg>
)
/** Without children its tip is its name. */
export const Btn = ({
  press,
  children,
  off,
  label,
  ...say
}: Say & { press: () => void; children?: ReactNode; off?: boolean; label?: string }) => (
  <button
    type="button"
    className={btnName(say, !children)}
    disabled={off}
    aria-label={label ?? (children ? undefined : say.tip)}
    aria-pressed={say.on}
    data-lu-tip={say.tip}
    onClick={press}
  >
    {say.sign && <Sign n={say.sign} />}
    {children}
  </button>
)
export const Note = ({ children, role }: { children: ReactNode; role?: 'status' }) => (
  <p className="lu-note" role={role}>
    {children}
  </p>
)
export const Badge = ({ how, children }: { how?: 'bad' | 'good'; children: ReactNode }) => (
  <span className={'lu-badge' + (how ? ` is-${how}` : '')}>{children}</span>
)
export const Key = ({ children }: { children: ReactNode }) => <kbd className="lu-key">{children}</kbd>
/** Where there would be something, and why there is nothing. */
export const Empty = ({ children }: { children: ReactNode }) => <div className="lu-empty">{children}</div>
export const Meter = ({ name, share }: { name: string; share: number }) => (
  <span
    className="lu-meter"
    role="meter"
    aria-label={name}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(share * 100)}
  >
    <i style={{ width: `${share * 100}%` }} />
  </span>
)
/** Something to take along: a press copies it. */
export const Code = ({ children }: { children: string }) => (
  <button
    type="button"
    className="lu-btn lu-code"
    data-lu-tip="Press to copy"
    onClick={() => void navigator.clipboard?.writeText(children)}
  >
    {children}
  </button>
)
