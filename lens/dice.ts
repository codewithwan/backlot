/** The same dice every time: without this two films of one thing are never alike, and nothing can be compared. */
let state = 1
export function roll(seed = 1) {
  state = (seed * 2654435761) >>> 0 || 1
}
export function next() {
  state = (state + 0x6d2b79f5) >>> 0
  let t = state
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** From now on every throw on this page comes from here. */
export function loadDice(seed = 1) {
  roll(seed)
  Math.random = next
}
