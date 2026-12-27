/** Whole matches, played by themselves in a moment: they end, nobody leaves the field, and somebody scores. */
import { expect, test } from 'bun:test'
import { Flight, PITCH, ROUND, speedFor } from '../src/match/ball'
import { Match, nothing } from '../src/match/match'

const SECS = 1 / 60
function play(seed: number, kind: 'plastic' | 'leather' = 'plastic', you: 0 | 1 | null = null) {
  const g = new Match({ seed, kind, you }),
    seen = { kick: 0, pass: 0, save: 0, tackle: 0, trick: 0, goal: 0, out: 0, post: 0, secs: 0 } as Record<string, number>
  for (let i = 0; i < 60 * 420 && g.phase !== 'end'; i++) {
    g.step(SECS)
    seen.secs += SECS
    for (const n of g.news) seen[n.what] = (seen[n.what] ?? 0) + 1
    for (const m of g.men) {
      if (!Number.isFinite(m.x + m.z + m.vx + m.vz + m.face)) throw new Error(`${m.who.id} is nowhere`)
      if (Math.abs(m.x) > PITCH.wallX || Math.abs(m.z) > PITCH.wallZ) throw new Error(`${m.who.id} left the field`)
    }
    if (!Number.isFinite(g.ball.x + g.ball.y + g.ball.z)) throw new Error('the ball is nowhere')
  }
  return { g, seen }
}
const games = Array.from({ length: 24 }, (_, i) => play(i + 1, i % 2 ? 'leather' : 'plastic'))

test('every match comes to an end, with a winner', () => {
  for (const { g } of games) {
    expect(g.phase).toBe('end')
    expect(g.score[0]).not.toBe(g.score[1])
  }
})
test('there is something to see: shots, passes, saves, tackles and goals', () => {
  const all = (n: string) => games.reduce((s, q) => s + (q.seen[n] ?? 0), 0) / games.length
  if (process.env.TELL) console.log(Object.fromEntries(['secs', 'kick', 'pass', 'save', 'tackle', 'trick', 'goal', 'out', 'post', 'tyre'].map((n) => [n, all(n).toFixed(1)])), games.map((q) => q.g.score.join(':')).join(' '))
  expect(all('goal')).toBeWithin(1.5, 6)
  expect(all('kick')).toBeGreaterThan(5)
  expect(all('pass')).toBeGreaterThan(8)
  expect(all('save')).toBeGreaterThan(1)
  expect(all('tackle')).toBeGreaterThan(3)
})
test('neither village always wins', () => {
  const won = games.filter((q) => q.g.score[0] > q.g.score[1]).length
  expect(won).toBeWithin(4, 21)
})
test('a pass arrives, and still rolls when it does', () => {
  for (const kind of ['plastic', 'leather'] as const)
    for (const far of [3, 7, 12]) {
      const b = new Flight(kind)
      b.put(0, -6)
      b.vz = speedFor(far, 3, kind)
      while (b.z < -6 + far && b.speed > 0.2) b.step(SECS)
      expect(b.speed).toBeWithin(1.5, 4.5)
    }
})
test('plastic jumps higher than leather, and slows down sooner', () => {
  const fall = (kind: 'plastic' | 'leather') => {
      const b = new Flight(kind)
      b.put(0, 0, 2)
      let high = 0,
        hit = false
      for (let i = 0; i < 90; i++) {
        hit = b.step(SECS) === 'ground' || hit
        if (hit) high = Math.max(high, b.y)
      }
      return high
    },
    shot = (kind: 'plastic' | 'leather') => {
      const b = new Flight(kind)
      b.put(0, -11, 1)
      Object.assign(b, { vz: 14, vy: 3 })
      for (let i = 0; i < 40; i++) b.step(SECS)
      return b.speed
    }
  expect(fall('plastic')).toBeGreaterThan(fall('leather') + 0.1)
  expect(shot('plastic')).toBeLessThan(shot('leather') - 1)
})
test('a tyre throws it back', () => {
  const b = new Flight('leather')
  b.put(5, 10)
  b.vz = 8
  let hit: unknown = null
  for (let i = 0; i < 60 && hit !== 'tyre'; i++) hit = b.step(SECS)
  expect(hit).toBe('tyre')
  expect(b.vz).toBeLessThan(0)
})
test('between the posts is a goal, against a post is none, and high over the tyres is out', () => {
  const at = (x: number, y: number) => {
    const b = new Flight('leather')
    b.put(x, 10, y)
    b.vz = 14
    b.vy = 1
    for (let i = 0; i < 60; i++) {
      const h = b.step(SECS)
      if (h && h !== 'ground') return h
    }
    return null
  }
  expect(at(0, 0.5)).toBe('goal')
  expect(at(PITCH.goal, 0.5)).toBe('post')
  expect(at(5, 1.2)).toBe('out')
})
test('whoever plays himself can pass, shoot, and gets somebody else when he loses the ball', () => {
  const g = new Match({ you: 0, hero: 'epen' }),
    w = nothing()
  for (let i = 0; i < 90; i++) g.step(SECS, w)
  expect(g.phase).toBe('play')
  expect(g.owner).toBe(g.hero)
  const before = g.hero
  g.step(SECS, { ...w, pass: true })
  for (let i = 0; i < 20; i++) g.step(SECS, w)
  expect(g.hero).not.toBe(before)
  expect(g.hero!.team).toBe(0)
  // on the right side of the screen stands the goal he shoots at
  expect(g.dir(0)).toBe(-1)
  g.ball.put(0, -6)
  g.give(g.hero!)
  Object.assign(g.hero!, { x: 0, z: -5.6, stun: 0, doing: null })
  for (let i = 0; i < 25; i++) g.step(SECS, { ...w, shoot: true })
  expect(g.charge).toBeGreaterThan(0.3)
  g.step(SECS, w)
  expect(g.hero!.doing?.name).toBe('shoot')
})
/** Somebody of the other village runs with the ball, and you stand `far` in his way. */
function duel(seed: number, far = 1.2) {
  const g = new Match({ seed, kind: 'plastic', you: 0, hero: 'togar' })
  while (g.phase !== 'play') g.step(SECS)
  const thief = g.hero!,
    o = g.men.find((m) => m.team === 1 && !m.keeper)!
  for (const m of g.men) if (m !== thief && m !== o && !m.keeper) Object.assign(m, { x: -8, stun: 9 })
  Object.assign(o, { x: 2, z: 0, vx: 0, vz: 0, stun: 0 })
  Object.assign(g.ball, { x: 2, z: 0.4 * g.dir(1), vx: 0, vy: 0, vz: 0 })
  g.give(o)
  g.hero = thief
  Object.assign(thief, { x: 2, z: far * g.dir(1), face: g.dir(1) > 0 ? Math.PI : 0, vx: 0, vz: 0, off: 0, stun: 0, wait: 0, doing: null })
  return { g, o, thief }
}
test('a ball that lies free is always his who presses then', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { g, o, thief } = duel(seed)
    Object.assign(o, { loose: true, since: 0.1, tap: 0.5, safe: 0, stun: 0.6 })
    expect(g.open).toBe(true)
    g.step(SECS, { ...nothing(), shoot: true })
    for (let i = 0; i < 15 && g.owner === o; i++) g.step(SECS)
    expect(g.owner).toBe(thief)
  }
})
test('whoever holds the button goes after the ball by himself, and gets it soon', () => {
  let got = 0
  for (let seed = 1; seed <= 20; seed++) {
    const { g } = duel(seed, 4)
    for (let i = 0; i < 60 * 5; i++) {
      g.step(SECS, { ...nothing(), shoot: g.owner?.team !== 0 })
      if (g.news.some((n) => n.what === 'won' && n.who.team === 0)) {
        got++
        break
      }
    }
  }
  expect(got).toBeGreaterThan(12)
})
test('the special thing needs a full bar, and is over after five seconds', () => {
  const { g } = duel(3)
  g.power = 0.9
  g.step(SECS, { ...nothing(), special: true })
  expect(g.hero!.fury).toBe(0)
  g.step(SECS)
  g.power = 1
  g.step(SECS, { ...nothing(), special: true })
  const m = g.hero!
  expect(m.fury).toBeGreaterThan(4.9)
  expect(g.power).toBeLessThan(0.01)
  for (let i = 0; i < 301; i++) m.step(SECS)
  expect(m.fury).toBeLessThanOrEqual(0)
})
/** A match in the middle of play, with the ball rolling free. */
function open(auto = false) {
  const g = new Match({ seed: 5, kind: 'plastic', you: 0, hero: 'ujang' }),
    of = (id: string) => g.men.find((m) => m.who.id === id)!
  g.auto = auto
  Object.assign(g, { phase: 'play', t: 0, owner: null })
  return { g, of, d: g.dir(0) }
}
test('over the side is a throw, over the end a corner or a goal kick, always for the others', () => {
  for (const [last, x, z, vx, vz, what, team] of [
    ['jali', -8.7, 3, -5, 0, 'throwin', 0],
    ['ujang', 8.7, 3, 5, 0, 'throwin', 1],
    ['jali', -5, 11, 0, 5, 'corner', 0],
    ['ujang', -5, 11, 0, 5, 'goalkick', 1],
    ['jali', -5, -11, 0, -5, 'goalkick', 0],
  ] as const) {
    const { g, of, d } = open(true)
    g.last = of(last)
    g.ball.put(x, z * d)
    Object.assign(g.ball, { vx, vz: vz * d })
    for (let i = 0; i < 60 && g.phase !== 'set'; i++) g.step(SECS, nothing())
    expect([g.piece?.what, g.piece?.team]).toEqual([what, team])
    for (let i = 0; i < 60 * 8 && g.phase === 'set'; i++) g.step(SECS, nothing())
    expect(g.phase).toBe('play')
    expect(g.last!.team).toBe(team)
  }
})
test('offside is whistled, but not after a throw, and not for somebody who stands right', () => {
  const calls = (ahead: number, kick: 'pass' | 'throw') => {
    const { g, of, d } = open()
    const [ujang, epen] = [of('ujang'), of('epen')]
    g.ball.put(0, d * 1.4)
    Object.assign(ujang, { x: 0, z: d, face: d < 0 ? Math.PI : 0 })
    Object.assign(epen, { x: -3, z: d * ahead })
    for (const m of g.men) if (m.team === 1 && !m.keeper) Object.assign(m, { x: 5, z: d * 5 })
    if (kick === 'throw') {
      g.last = of('jali')
      g.ball.put(-8.7, d * 1.4)
      g.ball.vx = -5
      for (let i = 0; i < 400 && !g.aims; i++) g.step(SECS, nothing())
      Object.assign(epen, { x: -5, z: d * ahead })
    } else g.give(ujang)
    g.pass(g.owner!, epen, false)
    for (let i = 0; i < 150; i++) {
      g.step(SECS, nothing())
      if (g.news.some((n) => n.what === 'offside')) return true
    }
    return false
  }
  expect(calls(8.4, 'pass')).toBe(true)
  expect(calls(3.5, 'pass')).toBe(false)
  expect(calls(8.4, 'throw')).toBe(false)
})
test('the ball stays at his feet while he runs and turns', () => {
  const { g, of } = open(),
    m = of('ujang')
  for (const q of g.men) if (q !== m) Object.assign(q, { x: q.team ? 8 : -8, z: q.z })
  g.give(m)
  let far = 0
  for (let i = 0; i < 60 * 3 && g.owner === m; i++) {
    const a = i / 40
    g.step(SECS, { ...nothing(), x: Math.sin(a) * 0.8, z: Math.cos(a) * 0.8 })
    if (i > 20 && g.owner === m) far = Math.max(far, m.far(g.ball.x, g.ball.z))
  }
  expect(far).toBeWithin(0.1, 0.75)
})
test('your keeper works by himself, and listens to you when he has it in his arms', () => {
  const { g, of } = open(),
    k = of('slamet')
  expect(g.hero).not.toBe(k)
  g.give(k, true)
  g.step(SECS, nothing())
  expect(g.hero).toBe(k)
  expect(g.aims).toBe(true)
  g.step(SECS, { ...nothing(), pass: true })
  for (let i = 0; i < 90 && g.owner === k; i++) g.step(SECS, nothing())
  expect(g.owner).not.toBe(k)
  expect(g.hero).not.toBe(k)
})
test('on Auto a match plays itself to the end, special things and all', () => {
  let special = 0
  for (let seed = 1; seed <= 4; seed++) {
    const g = new Match({ seed, kind: 'plastic', you: 0, hero: 'ujang' })
    g.auto = true
    for (let i = 0; i < 60 * 420 && g.phase !== 'end'; i++) {
      g.step(SECS, nothing())
      special += g.news.filter((n) => n.what === 'special' && n.who.team === 0).length
    }
    expect(g.phase).toBe('end')
  }
  expect(special).toBeGreaterThan(0)
})
test('nobody walks through a whole team with one key, and nobody is pushed along', () => {
  let [runs, walked] = [0, 0]
  for (let seed = 1; seed <= 16; seed++) {
    const g = new Match({ seed, kind: 'plastic', you: 0, hero: 'ujang' })
    let had: unknown = null
    for (let i = 0; i < 60 * 120 && g.phase !== 'end'; i++) {
      const w = nothing(),
        h = g.hero!
      if (g.phase === 'goal' && had && g.scorer === had) walked++
      if (g.owner === h && g.phase === 'play' && !g.held) {
        if (had !== h) runs++
        had = h
        const l = Math.hypot(h.x, 12.5 + h.z) || 1
        Object.assign(w, { sprint: true, x: -h.x / l, z: (-12.5 - h.z) / l })
      } else {
        had = null
        w.shoot = g.phase === 'play'
      }
      g.step(SECS, w)
    }
  }
  expect(runs).toBeGreaterThan(60)
  expect(walked / runs).toBeLessThan(0.12)
  // somebody stands, and somebody else runs at him
  const { g, of } = open(),
    [a, b] = [of('ujang'), of('jali')]
  g.last = null
  Object.assign(a, { x: 0, z: 0, vz: -4, stun: 0 })
  Object.assign(b, { x: 0, z: -0.5, vx: 0, vz: 0, stun: 1 })
  g.ball.put(6, 6)
  const z = b.z
  for (let i = 0; i < 20; i++) g.step(SECS, { ...nothing(), z: -1, sprint: true })
  expect(Math.abs(b.z - z)).toBeLessThan(0.3)
})
test('one goes to the ball, and the others keep their places', () => {
  let [n, near] = [0, 0]
  for (let seed = 1; seed <= 6; seed++) {
    const g = new Match({ seed, kind: 'plastic' })
    for (let i = 0; i < 60 * 100 && g.phase !== 'end'; i++) {
      g.step(SECS)
      if (g.phase !== 'play' || i % 20) continue
      n++
      near += g.men.filter((m) => !m.keeper && m.far(g.ball.x, g.ball.z) < 2.5).length
    }
  }
  expect(near / n).toBeLessThan(3)
})
test('a keeper who has thrown himself gets up before he throws it out', () => {
  const { g, of } = open(),
    k = of('slamet')
  k.act('dive')
  const dive = k.doing
  g.give(k, true)
  k.doing = dive
  g.step(SECS, { ...nothing(), pass: true })
  expect(g.aims).toBe(false)
  for (let i = 0; i < 60; i++) g.step(SECS, nothing())
  expect(g.owner).toBe(k)
  for (let i = 0; i < 90; i++) g.step(SECS, nothing())
  expect(g.aims).toBe(true)
})
test('after a goal nobody stands about: joy on one side, sorrow on the other', () => {
  const { g, of, d } = open(true)
  g.last = of('ujang')
  g.ball.put(0.4, d * 11.2)
  g.ball.vz = d * 6
  const seen = [new Set<string>(), new Set<string>()]
  for (let i = 0; i < 60 * 5; i++) {
    g.step(SECS, nothing())
    if (g.phase === 'goal') for (const m of g.men) if (m.doing) seen[m.team].add(m.doing.name)
  }
  expect([...seen[0]]).toEqual(expect.arrayContaining(['wings', 'hop']))
  expect(seen[0].has('knees') || seen[0].has('flip')).toBe(true)
  expect([...seen[1]]).toContain('sad')
})
