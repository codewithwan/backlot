/** Everything you type into. These are the only text fields of the Studio. */
import { type ComponentProps, type KeyboardEvent, useState } from 'react'
import { Btn } from './Btn'

const plain = { autoComplete: 'off', autoCorrect: 'off', spellCheck: false } as const
/** What is typed is not meant for the page, nor for the game. Escape still closes things. */
const own = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') e.stopPropagation()
}
export const TextBox = ({ onKeyDown, ...p }: Omit<ComponentProps<'input'>, 'type' | 'className'>) => (
  <input
    {...plain}
    {...p}
    type="text"
    className="lu-text"
    onKeyDown={(e) => {
      onKeyDown?.(e)
      own(e)
    }}
  />
)
export const TextArea = (p: Omit<ComponentProps<'textarea'>, 'className' | 'onKeyDown'>) => (
  <textarea {...plain} {...p} className="lu-text" onKeyDown={own} />
)
/** A number with a button on each side. The arrow keys work too, with Shift by ten. */
export function NumberBox({ label, v, set }: { label: string; v: number; set: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null),
    size = Math.abs(v) >= 10 ? 1 : 0.1,
    by = (n: number) => {
      set(+(v + n * size).toFixed(3))
      setText(null)
    }
  return (
    <span className="lu-number">
      <Btn label={`${label}, less`} press={() => by(-1)}>
        −
      </Btn>
      <TextBox
        inputMode="decimal"
        aria-label={label}
        value={text ?? String(Math.round(v * 1000) / 1000)}
        onFocus={() => setText(String(v))}
        onBlur={() => setText(null)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          by((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))
        }}
        onChange={(e) => {
          setText(e.target.value)
          const n = Number(e.target.value.replace(',', '.'))
          if (e.target.value.trim() && Number.isFinite(n)) set(n)
        }}
      />
      <Btn label={`${label}, more`} press={() => by(1)}>
        +
      </Btn>
    </span>
  )
}
