/** PNG pictures on a page: files of the game, and `photo:name` for what the player has taken. Each is read once, however many places show it, and thrown away when the last of them is gone. */
import { native } from '../engine'
import { faint, newSketch } from './sketch'

export type Photo = { id: number; w: number; h: number; places: number }
const NOTHING = new Float32Array(),
  known = new Map<string, Photo>()

/** Null when there is no such picture. */
export function show(src: string): Photo | null {
  const had = known.get(src)
  if (had) {
    had.places++
    return had
  }
  const own = /^photo:(.+)$/.exec(src),
    raw = own ? native.screen.kept!(own[1]) : native.bytes(src.replace(/^\//, '')),
    p = raw && native.picture(raw)
  if (!p) return null
  const { width: w, height: h } = p,
    photo = { id: newSketch(), w, h, places: 1 }
  native.ui.points(photo.id, w, h, faint(p.data))
  native.ui.sketch(photo.id, w, h, true, NOTHING)
  known.set(src, photo)
  return photo
}
export function hide(src: string) {
  const p = known.get(src)
  if (!p || --p.places) return
  known.delete(src)
  native.ui.wipe(p.id)
}
