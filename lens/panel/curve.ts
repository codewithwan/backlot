/** The motion as one line under the film, with a mark at every fault and at every sudden change of the picture. */
import { type Film, STEP } from '../run'

/** The colours of the page, so that a curve always goes with the panel around it. */
export const ink = (c: Element, name: string) => getComputedStyle(c).getPropertyValue(`--lu-${name}`).trim()
export function drawCurve(c: HTMLCanvasElement, f: Film) {
  const w = (c.width = Math.max(300, c.clientWidth * 2)),
    h = (c.height = 88),
    g = c.getContext('2d')!,
    m = f.motion
  g.clearRect(0, 0, w, h)
  if (!m) return
  const top = Math.max(0.4, ...m.speed),
    x = (t: number) => (t / Math.max(0.01, f.secs)) * w
  g.fillStyle = ink(c, 'raise')
  f.change.forEach((v, i) =>
    g.fillRect(x(((i + 0.1) / f.change.length) * f.secs), h - v * h, (w / f.change.length) * 0.8, v * h),
  )
  g.strokeStyle = ink(c, 'accent')
  g.lineWidth = 2.5
  g.beginPath()
  m.speed.forEach((v, i) => g.lineTo(x(i * STEP), h - 6 - (v / top) * (h - 16)))
  g.stroke()
  g.fillStyle = ink(c, 'bad')
  for (const q of m.faults) g.fillRect(x(q.t) - 2, 0, 4, h)
}
/** One small line, for a number that changes over the film. */
export function drawLine(l: number[], c: HTMLCanvasElement, colour: string) {
  const g = c.getContext('2d')!,
    lo = Math.min(0, ...l),
    hi = Math.max(0.01, ...l)
  c.width = 320
  c.height = 36
  g.strokeStyle = colour
  g.lineWidth = 2
  g.beginPath()
  l.forEach((v, i) => g.lineTo((i / l.length) * c.width, 33 - ((v - lo) / (hi - lo)) * 30))
  g.stroke()
}
