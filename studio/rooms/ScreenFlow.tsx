/** All screens at once, and the ways between them: forward as arrows with the words of the button, back as a word below the picture. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { fingers } from '../../lens/ui/window'
import { type Arrow, flow, type Screen } from '../screens'
import type { Picture } from './useScreens'

type Props = {
  screens: readonly Screen[]
  picture: (id: string) => Picture | null
  open: (id: string) => void
}
export const Shown = ({ s, p }: { s: Screen; p: Picture | null }) =>
  p ? (
    <img src={p.url} alt={`The screen ${s.name}`} draggable={false} loading="lazy" />
  ) : (
    <span className="s-none">{s.byHand ? `By hand: ${s.byHand}` : 'No picture yet'}</span>
  )
/** Sizes of the drawing, in pixels. */
const EDGE = 20,
  /** Between two columns, for the words of a button. */ GAP = [92, 132],
  NAME = 30,
  AIR = 26
function useWidth() {
  const at = useRef<HTMLDivElement>(null),
    [wide, set] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(() => set(at.current!.clientWidth))
    watch.observe(at.current!)
    return () => watch.disconnect()
  }, [])
  return [at, wide] as const
}
/** Where every screen stands, and every arrow with its words. */
function place(screens: readonly Screen[], wide: number) {
  const { at, cols, arrows } = flow(screens),
    n = cols.length,
    line = fingers() ? 40 : 26,
    gap = Math.round(Math.max(GAP[0], Math.min(GAP[1], (wide - EDGE * 2 - 170 * n) / Math.max(1, n - 1)))),
    // as large as fits, but never so small that nothing can be seen on it: then the drawing scrolls
    w = Math.round(Math.max(170, Math.min(300, (wide - EDGE * 2 - gap * (n - 1)) / n))),
    h = Math.round(w / 1.6),
    backs = (id: string) => arrows.filter((a) => a.from === id && a.back),
    row = h + NAME + AIR + line * Math.max(0, ...screens.map((s) => backs(s.id).length)),
    rows = Math.max(1, ...cols.map((c) => c.length)),
    spot = new Map(
      [...at].map(([id, q]) => [
        id,
        {
          x: EDGE + q.col * (w + gap),
          y: EDGE + q.row * row + ((rows - cols[q.col].length) * row) / 2,
        },
      ]),
    ),
    ahead = arrows.filter((a) => !a.back),
    /** Several arrows at one side of a picture stand under each other, in the order of where they go. */
    port = (a: Arrow, side: 'from' | 'to') => {
      const other = side === 'from' ? 'to' : 'from',
        kin = ahead
          .filter((q) => q[side] === a[side])
          .sort((p, q) => spot.get(p[other])!.y - spot.get(q[other])!.y),
        s = spot.get(a[side])!
      return s.y + (h * (kin.indexOf(a) + 1)) / (kin.length + 1)
    },
    lines = ahead.map((a) => {
      const x1 = spot.get(a.from)!.x + w,
        x2 = spot.get(a.to)!.x,
        [y1, y2] = [port(a, 'from'), port(a, 'to')],
        half = (x2 - x1) / 2
      return {
        ...{ a, id: `${a.from} ${a.to}`, x: x1 + half, y: (y1 + y2) / 2 },
        d: `M${x1},${y1} C${x1 + half},${y1} ${x2 - half},${y2} ${x2 - 7},${y2}`,
        end: `M${x2 - 8},${y2 - 4} L${x2 - 1},${y2} L${x2 - 8},${y2 + 4}z`,
      }
    })
  // words between the same two columns do not lie on each other
  for (const x of new Set(lines.map((l) => l.x))) {
    const own = lines.filter((l) => l.x === x).sort((p, q) => p.y - q.y)
    own.forEach((l, i) => i && (l.y = Math.max(l.y, own[i - 1].y + 25)))
  }
  return {
    ...{ w, h, gap, spot, lines, backs },
    width: EDGE * 2 + n * w + (n - 1) * gap,
    height: EDGE * 2 + rows * row,
  }
}
export function ScreenFlow({ screens, picture, open }: Props) {
  const [box, wide] = useWidth(),
    [near, see] = useState(''),
    { w, h, gap, spot, lines, backs, width, height } = useMemo(() => place(screens, wide), [screens, wide]),
    name = (id: string) => screens.find((s) => s.id === id)?.name ?? id,
    lit = (a: Arrow) => (near === a.from || near === a.to ? ' is-lit' : near ? ' is-far' : '')
  return (
    <div ref={box} className="lu s-flow">
      <div style={{ width, height }}>
        <svg width={width} height={height} aria-hidden>
          {lines.map(({ a, id, d, end }) => (
            <g key={id} className={lit(a)}>
              <path d={d} />
              <path d={end} className="is-end" />
            </g>
          ))}
        </svg>
        {lines.map(
          ({ a, id, x, y }) =>
            !!a.by.length && (
              <span
                key={id}
                className={`s-by${lit(a)}`}
                style={{ left: x, top: y, maxWidth: gap - 18 }}
                data-lu-tip={`${name(a.from)}: ${a.by.join(' or ')}, to ${name(a.to)}`}
              >
                {a.by.join(' or ')}
              </span>
            ),
        )}
        {screens.map((s) => {
          const at = spot.get(s.id)!,
            p = picture(s.id)
          return (
            <div
              key={s.id}
              className="s-screen"
              style={{ left: at.x, top: at.y, width: w }}
              onPointerEnter={() => see(s.id)}
              onPointerLeave={() => see('')}
            >
              <button
                type="button"
                onClick={() => open(s.id)}
                onFocus={() => see(s.id)}
                onBlur={() => see('')}
              >
                <span className="s-shot" style={{ height: h }}>
                  <Shown s={s} p={p} />
                </span>
                <b>{s.name}</b>
                {p?.old && <small>older than the game</small>}
              </button>
              {backs(s.id).map((a) => (
                <button
                  key={a.to}
                  type="button"
                  className="s-back"
                  onClick={() => open(a.to)}
                  onPointerEnter={() => see(a.to)}
                  onPointerLeave={() => see(s.id)}
                >
                  {`${a.by.join(' or ') || 'back'} `}
                  <small>{`to ${name(a.to)}`}</small>
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
/** The same for a narrow window: one under the other, and under each where it leads. */
export function ScreenList({ screens, picture, open }: Props) {
  const { arrows } = useMemo(() => flow(screens), [screens]),
    to = (id: string) => document.getElementById(`screen-${id}`)?.scrollIntoView({ behavior: 'smooth' })
  return (
    <div className="lu lu-page s-one">
      {screens.map((s) => (
        <section key={s.id} id={`screen-${s.id}`}>
          <button type="button" onClick={() => open(s.id)}>
            <span className="s-shot">
              <Shown s={s} p={picture(s.id)} />
            </span>
            <b>{s.name}</b>
            {picture(s.id)?.old && <small>older than the game</small>}
          </button>
          {arrows
            .filter((a) => a.from === s.id)
            .map((a) => (
              <button key={a.to} type="button" className="s-back" onClick={() => to(a.to)}>
                {`${a.by.join(' or ') || 'leads'} `}
                <small>{`to ${screens.find((q) => q.id === a.to)?.name}`}</small>
              </button>
            ))}
        </section>
      ))}
    </div>
  )
}
