/** Feet that slide are the first thing one sees. For every player: a foot on the ground stays where it is, and nothing goes through the earth. */
import { expect, test } from 'bun:test'
import { PLAYERS } from '../src/players'
import { type Move, MOVES, Player } from '../src/world/player'
import { lowest, sole } from './body'

const SECS = 1 / 60
/** Metres a second a standing foot may drift at most, much less than an eye can see. */
const SLIDE = 0.4
const SIDES = ['L', 'R'] as const

for (const { id, name } of PLAYERS)
  for (const [move, called] of MOVES)
    test(`${name}, ${called}: feet stand still and stay above the ground`, () => {
      const p = new Player(id, move),
        was: Record<string, { z: number; down: boolean }> = {}
      let slide = 0,
        low = 9
      for (let i = 0; i < 120; i++) p.step(SECS)
      for (let i = 0; i < 330; i++) {
        p.step(SECS)
        SIDES.forEach((s, n) => {
          const now = { z: sole(p, s).z, down: p.pose.feet[n].y < 0.001 }
          // he runs on the spot here, so a foot that stands goes back as fast as he goes forward
          if (now.down && was[s]?.down) slide = Math.max(slide, Math.abs((now.z - was[s].z) / SECS + p.pace))
          was[s] = now
        })
        if (i % 6 === 0) low = Math.min(low, lowest(p))
      }
      expect(slide).toBeLessThan(SLIDE)
      expect(low).toBeGreaterThan(-0.012)
    })

test('going from any movement to any other never throws a foot away', () => {
  for (const { id } of PLAYERS)
    for (const [a] of MOVES)
      for (const [b] of MOVES) {
        const p = new Player(id, a as Move)
        for (let i = 0; i < 70; i++) p.step(SECS)
        const last = SIDES.map((s) => sole(p, s))
        p.play(b as Move)
        for (let i = 0; i < 90; i++) {
          p.step(SECS)
          SIDES.forEach((s, n) => {
            const now = sole(p, s)
            expect(now.distanceTo(last[n]) / SECS).toBeLessThan(16)
            last[n] = now
          })
        }
      }
})
