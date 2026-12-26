/** Drag to turn, scroll to come closer. */
import type { Look } from '../target'

export function turn(view: HTMLElement, look: Look) {
  let at: { x: number; y: number } | null = null
  const down = (e: PointerEvent) => {
      at = { x: e.clientX, y: e.clientY }
      view.setPointerCapture(e.pointerId)
    },
    move = (e: PointerEvent) => {
      if (!at) return
      look.yaw -= (e.clientX - at.x) * 0.008
      look.pitch = Math.min(1.5, Math.max(-1.4, look.pitch + (e.clientY - at.y) * 0.008))
      at = { x: e.clientX, y: e.clientY }
    },
    up = () => {
      at = null
    },
    wheel = (e: WheelEvent) => {
      e.preventDefault()
      look.zoom = Math.min(4, Math.max(0.05, look.zoom * Math.exp(e.deltaY * 0.001)))
    }
  view.addEventListener('pointerdown', down)
  view.addEventListener('pointermove', move)
  view.addEventListener('pointerup', up)
  view.addEventListener('pointercancel', up)
  view.addEventListener('wheel', wheel, { passive: false })
  return up
}
