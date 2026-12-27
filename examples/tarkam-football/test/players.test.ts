import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { PLAYERS, type Position, rating, STATS, type Stats, TEAMS, WEIGHTS } from '../src/players'
import { still, swap } from '../src/world/body/pose'
import { bodyOf, lookOf } from '../src/world/looks'
import { styleOf } from '../src/world/moves/style'
import values from '../src/values.json'

const all = (n: number) => Object.fromEntries(STATS.map((s) => [s, n])) as Stats
const positions = Object.keys(WEIGHTS) as Position[]

test('what counts at a position adds up to one', () => {
  for (const p of positions) expect(STATS.reduce((n, s) => n + WEIGHTS[p][s], 0)).toBeCloseTo(1, 6)
})
test('the same everywhere is the same as a rating, and it stays within 1 to 99', () => {
  for (const position of positions) {
    for (const n of [1, 50, 99]) expect(rating({ position, stats: all(n) })).toBe(n)
    expect(rating({ position, stats: all(0) })).toBe(1)
    expect(rating({ position, stats: all(140) })).toBe(99)
  }
})
test('a position asks for its own strength', () => {
  const wall = { ...all(50), defending: 95, strength: 90 },
    quick = { ...all(50), pace: 95, dribbling: 90 }
  expect(rating({ position: 'defender', stats: wall })).toBeGreaterThan(rating({ position: 'winger', stats: wall }))
  expect(rating({ position: 'winger', stats: quick })).toBeGreaterThan(rating({ position: 'defender', stats: quick }))
})
test('Ujang, worked out by hand', () => {
  // 88 * .25 + 74 * .35 + 58 * .05 + 86 * .25 + 31 * .02 + 45 * .08 = 76.52
  expect(rating(PLAYERS.find((p) => p.id === 'ujang')!)).toBe(77)
})
test('every player is whole: numbers from 1 to 99, a name of his own, and a look', () => {
  expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length)
  for (const p of PLAYERS) {
    for (const s of STATS) {
      expect(p.stats[s]).toBeInteger()
      expect(p.stats[s]).toBeWithin(1, 100)
    }
    expect(lookOf(p.id).tall).toBeWithin(1.2, 1.6)
    expect(existsSync(`${import.meta.dir}/../public/assets/players/${p.id}.glb`)).toBe(true)
  }
  // nobody stands or cheers like somebody else
  expect(new Set(PLAYERS.map((p) => styleOf(p.id))).size).toBe(PLAYERS.length)
})
test('five play for each village, one of them in the goal, and no number is worn twice', () => {
  for (const t of TEAMS) {
    const l = PLAYERS.filter((p) => p.team === t.id)
    expect(l.length).toBe(5)
    expect(l.filter((p) => p.position === 'keeper').length).toBe(1)
    expect(new Set(l.map((p) => p.number)).size).toBe(5)
    expect(Object.keys(values)).toContain(t.id)
  }
})
test('everybody has his own foot, and clothes for a day without a match', () => {
  const l = PLAYERS.map((p) => p.foot)
  for (const foot of ['right', 'left', 'both'] as const) expect(l.filter((f) => f === foot).length).toBeGreaterThan(1)
  for (const p of PLAYERS) {
    expect(p.plastic).toBeWithin(1, 100)
    expect(existsSync(`${import.meta.dir}/../public/assets/players/${bodyOf(p.id, 'daily')}.glb`)).toBe(true)
  }
  // some of them play without shoes
  expect(PLAYERS.filter((p) => lookOf(p.id, 'daily').feet === 'bare').length).toBeWithin(3, 9)
})
test('a pose that is swapped twice is the one it was', () => {
  const p = still()
  p.hips.w = 0.3
  p.feet[0].z = 0.5
  p.arms[1].f = 1
  const was = JSON.stringify(p)
  expect(JSON.stringify(swap(p))).not.toBe(was)
  expect(JSON.stringify(swap(p)).replaceAll('-0,', '0,').replaceAll('-0}', '0}')).toBe(was)
})
