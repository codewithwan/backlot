/** A button that asks for a file; dropping one on it works too. */
import { type ReactNode, useRef, useState } from 'react'
import { btnName } from '../../lens/ui/parts'

export function FileButton({
  accept,
  on,
  children,
}: {
  accept: string
  on: (f: File) => void
  children: ReactNode
}) {
  const box = useRef<HTMLInputElement>(null),
    [over, setOver] = useState(false)
  const take = (f: File | undefined) => {
    if (f) on(f)
    // the same file again is a new choice
    if (box.current) box.current.value = ''
  }
  return (
    <>
      <button
        type="button"
        className={btnName({ wide: true, on: over })}
        onClick={() => box.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          take(e.dataTransfer.files[0])
        }}
      >
        {children}
      </button>
      <input ref={box} type="file" hidden accept={accept} onChange={(e) => take(e.target.files?.[0])} />
    </>
  )
}
