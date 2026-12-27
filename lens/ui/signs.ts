/** The few pictures on buttons, as lines on a field of 16 by 16. */
export const SIGNS = {
  open: 'M6 3l5 5-5 5',
  play: 'M5 3l8 5-8 5z',
  pause: 'M5.5 3v10M10.5 3v10',
  on: 'M4 3l6 5-6 5M12.5 3v10',
  back: 'M12 3L6 8l6 5M3.5 3v10',
  left: 'M2.5 3h11v10h-11zM6.5 3v10',
  right: 'M2.5 3h11v10h-11zM9.5 3v10',
  film: 'M2.5 3.5h11v9h-11zM5.5 3.5v9M10.5 3.5v9M2.5 8h3M10.5 8h3',
  stage: 'M8 2.5l5 2.8v5.4l-5 2.8-5-2.8V5.3zM3 5.3l5 2.8 5-2.8M8 8.1v5.4',
  keys: 'M1.5 4h13v8h-13zM4 6.7h.01M6.7 6.7h.01M9.4 6.7h.01M12 6.7h.01M5 9.4h6',
  copy: 'M5.5 5.5h7v7h-7zM3.5 10.5v-7h7',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  down: 'M4 6.5l4 4 4-4',
  add: 'M8 3.5v9M3.5 8h9',
  shut: 'M4 4l8 8M12 4l-8 8',
} as const
export type Sign = keyof typeof SIGNS
const SVG = 'http://www.w3.org/2000/svg'
/** Lines on a square field. */
export function drawn(d: string, field: number) {
  const s = document.createElementNS(SVG, 'svg'),
    p = document.createElementNS(SVG, 'path')
  s.setAttribute('viewBox', `0 0 ${field} ${field}`)
  s.setAttribute('class', 'lu-sign')
  s.setAttribute('aria-hidden', 'true')
  p.setAttribute('d', d)
  s.append(p)
  return s
}
export const sign = (name: Sign) => drawn(SIGNS[name], 16)
