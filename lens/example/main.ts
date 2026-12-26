/** The smallest project that uses Lens: two balls on a flat canvas, no library at all. Copy this file to begin with another project.
    Run in this folder: bun ../cli.ts film good bad */
import { openDoor } from '../page'
import { panel } from '../panel/panel'
import '../ui/ui.css'
import '../panel/panel.css'
import type { Look, Point, Target } from '../target'

class Example implements Target {
  project = 'Example'
  canvas = document.createElement('canvas')
  private id = 'good'
  private t = 0
  subjects = () => [
    { id: 'good', name: 'A ball that bounces', group: 'Balls', secs: 3 },
    { id: 'bad', name: 'A ball that skips a piece of its way', group: 'Balls', secs: 3 },
  ]
  open(id: string) {
    this.id = id
    this.t = 0
  }
  resize(width: number, height: number) {
    Object.assign(this.canvas, { width, height })
  }
  private at = () => ({
    x: -0.7 + this.t * 0.3 + (this.id === 'bad' && this.t > 1.5 ? 0.35 : 0),
    y: 0.6 * Math.abs(Math.cos(this.t * 4)),
  })
  step(dt: number, look: Look) {
    this.t = (this.t + dt) % 4
    const g = this.canvas.getContext('2d')!,
      { width: w, height: h } = this.canvas,
      k = (h * 0.4) / look.zoom,
      { x, y } = this.at()
    g.fillStyle = '#8f9aa6'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#e0603a'
    g.beginPath()
    g.arc(w / 2 + x * k, h * 0.75 - y * k, 0.12 * k, 0, 7)
    g.fill()
  }
  points(): Point[] {
    const { x, y } = this.at()
    return [{ name: 'ball', at: [x, y, 0], seen: true, size: 0.24 }]
  }
  size = () => 1.6
}
const target = new Example()
panel(document.getElementById('lens')!, target, openDoor(target))
