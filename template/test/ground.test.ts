import { expect, test } from 'bun:test'
import { high, places, SEA } from '../src/world/ground'
import { ISLAND } from '../src/world/values'

test('the middle is dry, the edge is under water', () => {
  expect(high(0, 0)).toBeGreaterThan(SEA)
  for (let a = 0; a < 6.28; a += 0.2)
    expect(high(Math.sin(a) * ISLAND.size * 1.1, Math.cos(a) * ISLAND.size * 1.1)).toBeLessThan(SEA)
})
test('things stand on dry ground and apart from each other', () => {
  const all = places(ISLAND.trees, 3, 2.6)
  expect(all.length).toBe(ISLAND.trees)
  for (const p of all) {
    expect(high(p.x, p.z)).toBeGreaterThan(SEA)
    for (const q of all) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(2.6)
  }
})
