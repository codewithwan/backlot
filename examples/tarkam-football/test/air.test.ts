/** The ball in the air, in hands, and during a trick: it falls as things fall, and never jumps from one place to another. */
import { expect, test } from 'bun:test'
import { PITCH, ROUND } from '../src/match/ball'
import { Match, nothing } from '../src/match/match'

const SECS = 1 / 60
function open(auto = true) {
  const g = new Match({ seed: 5, kind: 'plastic', you: 0, hero: 'ujang' }),
    of = (id: string) => g.men.find((m) => m.who.id === id)!
  g.auto = auto
  Object.assign(g, { phase: 'play', t: 0, owner: null })
  return { g, of, d: g.dir(0) }
}
test('a ball that comes high is taken with the chest, and falls to his feet by itself', () => {
  const { g, of } = open(false),
    m = of('ujang')
  for (const q of g.men) if (q !== m) Object.assign(q, { x: q.team ? 8 : -8 })
  Object.assign(m, { x: 0, z: 0, vx: 0, vz: 0, face: 0 })
  g.ball.put(0, 0.3, 1)
  Object.assign(g.ball, { vz: -1, vy: -1 })
  g.last = m
  let [taken, landed, y, fastest] = [-1, -1, 1, 0]
  for (let i = 0; i < 90; i++) {
    g.step(SECS, nothing())
    if (taken < 0 && g.owner === m) {
      taken = i
      expect(m.doing?.name).toBe('chest')
    } else if (taken >= 0) fastest = Math.max(fastest, (y - g.ball.y) / SECS)
    y = g.ball.y
    if (taken >= 0 && landed < 0 && y < ROUND + 0.01) landed = i
  }
  expect(taken).toBeGreaterThanOrEqual(0)
  // from the chest to the ground takes a third of a second and more
  expect(landed - taken).toBeGreaterThan(18)
  expect(fastest).toBeLessThan(5)
})
test('in a whole match the ball never jumps', () => {
  let worst = 0,
    what = ''
  for (let seed = 1; seed <= 8; seed++) {
    const g = new Match({ seed, kind: 'plastic' })
    let was = { x: 0, y: ROUND, z: 0, phase: g.phase, arms: false }
    for (let i = 0; i < 60 * 200 && g.phase !== 'end'; i++) {
      g.step(SECS)
      const { x, y, z } = g.ball,
        far = Math.hypot(x - was.x, y - was.y, z - was.z) / SECS
      // a kick-off puts it back in the middle, and a keeper has it in his arms
      if (g.phase !== 'ready' && was.phase !== 'ready' && !g.inHands && !was.arms && far > worst) [worst, what] = [far, `${far.toFixed(1)} m/s: ${seed}, ${g.phase}, ${g.owner?.who.id} ${g.owner?.doing?.name}`]
      was = { x, y, z, phase: g.phase, arms: g.inHands }
    }
  }
  if (process.env.TELL) console.log(what)
  expect(worst).toBeLessThan(24)
})
test('a throw comes flying to whoever waits for it, and lands in his hands', () => {
  const { g, of, d } = open()
  g.last = of('jali')
  g.ball.put(-8.7, d * 3)
  g.ball.vx = -5
  let [flew, caught] = [false, false]
  let was = { ...g.ball }
  for (let i = 0; i < 60 * 6 && !caught; i++) {
    g.step(SECS, nothing())
    const p = g.piece
    if (p?.fly && !p.on) {
      flew = true
      expect(p.by.doing?.name).toBe('catch')
      expect(Math.hypot(g.ball.x - was.x, g.ball.y - was.y, g.ball.z - was.z) / SECS).toBeLessThan(12)
    }
    was = { ...g.ball }
    if (p && p.on > 0) {
      caught = true
      expect(p.by.far(g.ball.x, g.ball.z)).toBeLessThan(0.5)
      expect(g.ball.y).toBeGreaterThan(0.7)
    }
  }
  expect(flew && caught).toBe(true)
})
test('every trick keeps the ball close, and he can go on out of it', () => {
  for (const [way, name] of [[0, 'stepover'], [1.4, 'croqueta'], [Math.PI, 'roulette']] as const) {
    const { g, of } = open(false),
      m = of('ujang')
    for (const q of g.men) if (q !== m) Object.assign(q, { x: q.team ? 8 : -8 })
    Object.assign(m, { x: 0, z: 0, vz: 2, face: 0 })
    g.ball.put(0, 0.35)
    g.give(m)
    const w = { ...nothing(), x: 0, z: 1 }
    for (let i = 0; i < 20; i++) g.step(SECS, w)
    g.trick(m, m.face + way)
    expect(m.doing?.name).toBe(name)
    expect(m.busy).toBe(false)
    let [far, side] = [0, 0]
    const x = m.x
    for (let i = 0; i < 40; i++) {
      g.step(SECS, w)
      far = Math.max(far, m.far(g.ball.x, g.ball.z))
      side = Math.max(side, Math.abs(m.x - x))
    }
    expect(g.owner).toBe(m)
    expect(far).toBeLessThan(0.75)
    if (name !== 'roulette') expect(side).toBeGreaterThan(0.2)
  }
})
test('a cross before the goal is met in the air, and some of them go in', () => {
  const seen: Record<string, number> = {}
  let goals = 0
  for (let seed = 1; seed <= 60; seed++) {
    const g = new Match({ seed, kind: 'leather' }),
      d = g.dir(0),
      of = (id: string) => g.men.find((m) => m.who.id === id)!
    Object.assign(g, { phase: 'play', t: 0, owner: null })
    Object.assign(of('ujang'), { x: 5.5, z: d * 8.4, face: -Math.PI / 2 })
    Object.assign(of('epen'), { x: 0.6, z: d * 7.6, face: Math.PI / 2 })
    g.ball.put(5.2, d * 8.4)
    g.give(of('ujang'))
    g.pass(of('ujang'), of('epen'), true)
    for (let i = 0; i < 200; i++) {
      g.step(SECS)
      for (const n of g.news) seen[n.what] = (seen[n.what] ?? 0) + 1
      if (g.phase === 'goal') {
        goals++
        break
      }
    }
  }
  if (process.env.TELL) console.log(seen, goals)
  expect((seen.overhead ?? 0) + (seen.nod ?? 0)).toBeGreaterThan(20)
  expect(seen.overhead ?? 0).toBeGreaterThan(5)
  expect(goals).toBeGreaterThan(5)
})
test('whoever has gone over on his back gets up again', () => {
  const { g, of, d } = open(false),
    m = of('epen')
  Object.assign(m, { x: 0, z: d * 7, face: 0 })
  g.last = of('ujang')
  m.act('overhead')
  for (let i = 0; i < 60 * 1.8; i++) g.step(SECS, nothing())
  expect(m.doing?.name).not.toBe('overhead')
  expect(Math.abs(m.z)).toBeLessThan(PITCH.wallZ)
})
