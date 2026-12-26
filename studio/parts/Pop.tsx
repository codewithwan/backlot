/** A small sheet that opens at a button, above everything, and stays inside the window. */
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Place = { left: number; width: number; top?: number; bottom?: number; maxHeight: number }
const GAP = 5,
  EDGE = 8
/** Below the button, or above it when there is more room there. */
function place(r: DOMRect, wide: number): Place {
  const width = Math.max(r.width, wide),
    left = Math.max(EDGE, Math.min(r.left, innerWidth - width - EDGE)),
    under = innerHeight - r.bottom - GAP - EDGE,
    over = r.top - GAP - EDGE
  return under >= 220 || under >= over
    ? { left, width, top: r.bottom + GAP, maxHeight: Math.min(320, under) }
    : { left, width, bottom: innerHeight - r.top + GAP, maxHeight: Math.min(320, over) }
}
export function Pop({
  at,
  close,
  wide = 0,
  children,
}: {
  at: RefObject<HTMLElement | null>
  close: () => void
  wide?: number
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null),
    [style, setStyle] = useState<Place | null>(null),
    shut = useRef(close)
  shut.current = close
  useLayoutEffect(() => {
    if (at.current) setStyle(place(at.current.getBoundingClientRect(), wide))
  }, [at, wide])
  useEffect(() => {
    const away = (e: Event) => {
      const t = e.target as Node
      if (!box.current?.contains(t) && !(e.type === 'pointerdown' && at.current?.contains(t))) shut.current()
    }
    const all = ['pointerdown', 'scroll', 'resize', 'blur']
    for (const n of all) window.addEventListener(n, away, n !== 'blur')
    return () => {
      for (const n of all) window.removeEventListener(n, away, n !== 'blur')
    }
  }, [at])
  return createPortal(
    <div ref={box} className="lu s-pop" style={style ?? { visibility: 'hidden' }}>
      {children}
    </div>,
    document.body,
  )
}
