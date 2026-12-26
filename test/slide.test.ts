import { expect, test } from 'bun:test'
import { Slide } from '../native/page/motion'
import { AT } from '../native/page/paint'

const look = (x: number) => {
  const p = new Float32Array(200)
  p[AT.matrix + 4] = x
  return p
}
const shownAt = (s: Slide, now: number, to: number) => {
  const p = look(to)
  s.put(now, p)
  return p[AT.matrix + 4]
}
test('a change arrives although its look is worked out again before every picture', () => {
  const s = new Slide()
  let x = 0
  for (let now = 0; now <= 1000; now += 16) {
    s.note('transform 0.5s linear', look(x), look(100), {}, {}, now)
    x = shownAt(s, now, 100)
  }
  expect(x).toBe(100)
})
test('a new goal on the way is taken from where it is now', () => {
  const s = new Slide()
  s.note('transform 1s linear', look(0), look(100), {}, {}, 0)
  const half = shownAt(s, 500, 100)
  s.note('transform 1s linear', look(half), look(0), {}, {}, 500)
  expect(shownAt(s, 500, 0)).toBeCloseTo(half)
  expect(shownAt(s, 1500, 0)).toBe(0)
})
