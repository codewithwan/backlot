/** What somebody thinks whom nobody plays: where to run, when to pass, shoot or tackle. He looks up a few times in a second, not all the time. */
import { PITCH } from './ball'
import type { Man } from './man'
import type { Match, Piece } from './match'

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** Where each of them likes to be when his team has the ball: across the field, and how far ahead of the ball. */
const HOME: Record<string, readonly [side: number, ahead: number]> = { defender: [0.12, -5.2], midfielder: [-0.62, -0.8], winger: [0.8, 3.4], striker: [-0.22, 5.8], keeper: [0, 0] }

function go(m: Man, x: number, z: number, v: number, near = 0.25) {
  const [dx, dz] = [x - m.x, z - m.z],
    d = Math.hypot(dx, dz),
    // whoever stands does not set off for a hand's breadth, and nobody creeps
    k = d < (m.speed < 0.4 && near > 0.2 ? near * 3 : near) ? 0 : Math.min(v, Math.max(1.5, (d - near) * 2.6))
  m.wx = d ? (dx / d) * k : 0
  m.wz = d ? (dz / d) * k : 0
}
/** Where a loose ball will be when he gets there. */
function meet(g: Match, m: Man) {
  const { ball } = g
  let [x, z, vx, vz] = [ball.x, ball.z, ball.vx, ball.vz]
  for (let i = 1; i <= 14; i++) {
    const t = i * 0.12
    if (m.far(x, z) < m.sprint * t * 0.92 + 0.3) break
    x += vx * 0.12
    z += vz * 0.12
    const v = Math.hypot(vx, vz),
      less = Math.max(0, 1 - 0.12 * (0.05 * v + 1.3 / Math.max(0.5, v)))
    vx *= less
    vz *= less
  }
  return [clamp(x, -PITCH.wallX + 0.25, PITCH.wallX - 0.25), clamp(z, -PITCH.wallZ + 0.25, PITCH.wallZ - 0.25)] as const
}
/** `only` = he just goes to the ball: somebody plays him, but has let go. */
export function mind(g: Match, m: Man, secs: number, only = false) {
  if (only) {
    const [x, z] = meet(g, m)
    return go(m, x, z, m.run, 0.1)
  }
  if (m.keeper) return keeper(g, m, secs)
  if (m.busy) return
  m.think -= secs
  if (g.owner === m) return carry(g, m)
  if (g.to === m && !g.owner) return go(m, ...meet(g, m), m.sprint * 0.95, 0.1)
  if (m.think <= 0) {
    m.think = 0.16 + 0.12 * g.dice() + 0.22 * (1 - g.nerve(m))
    m.fast = false
    if (!g.owner) loose(g, m)
    else if (g.owner.team === m.team) support(g, m)
    else defend(g, m)
  }
  go(m, m.tx, m.tz, (m.fast ? m.sprint * 0.94 : m.run) * (0.8 + 0.2 * g.nerve(m)))
}
/** Nobody has it: the nearest one of each team goes, and whoever it is meant for. */
function loose(g: Match, m: Man) {
  const first = g.to?.team === m.team ? g.to : g.nearest(m.team, g.ball.x + g.ball.vx * 0.35, g.ball.z + g.ball.vz * 0.35)
  // the ball is on its way to one of the others: only who can be there first tries it
  const theirs = g.to && g.to.team !== m.team
  if (first === m && theirs && g.to!.far(g.ball.x, g.ball.z) + 0.6 < m.far(g.ball.x, g.ball.z)) return defend(g, m)
  if (first === m || (first === g.hero && !g.auto && m === second(g, m, first))) {
    ;[m.tx, m.tz] = meet(g, m)
    m.fast = m.far(m.tx, m.tz) > 1
  } else if (g.last?.team === m.team) support(g, m)
  else defend(g, m)
}
const second = (g: Match, m: Man, first: Man) => g.men.filter((q) => q.team === m.team && !q.keeper && q !== first).sort((a, b) => a.far(g.ball.x, g.ball.z) - b.far(g.ball.x, g.ball.z))[0]
/** His own team has it: everybody has his own piece of the field, and from there he comes, goes, and asks for it. */
function support(g: Match, m: Man) {
  const d = g.dir(m.team),
    [side, ahead] = HOME[m.who.position],
    o = g.owner,
    b = g.ball.z * d,
    // now and then he sets off, and comes back again
    run = Math.sin(g.left * 0.9 + m.who.seed * 2.3)
  // whoever took somebody's place leaves his own to him: the one with the ball is where he is
  m.tx = side * 8.6 * -d + g.ball.x * 0.12 + 0.8 * Math.sin(g.left * 0.6 + m.who.seed)
  m.tz = clamp(b + ahead + (run > 0.55 ? 2.4 : 0), -9.6, 10) * d
  // the one with the ball always has somebody near, to the side, whom he can give it to
  const near = o && o !== m ? g.men.filter((q) => q.team === m.team && !q.keeper && q !== o).sort((a, b) => a.far(o.x, o.z) - b.far(o.x, o.z))[0] : null
  if (near === m && o) {
    const to = Math.sign(m.x - o.x || -o.x) || 1
    m.tx = clamp(o.x + to * 4.8, -8, 8)
    m.tz = o.z - d * 0.8
  }
  // away from whoever guards him, and not into the one with the ball
  for (const q of g.men) {
    if (q === m) continue
    const f = q.far(m.tx, m.tz),
      room = q.team === m.team ? 4 : 1.9
    if (f < room && f > 0.01) {
      m.tx += ((m.tx - q.x) / f) * (room - f) * 0.7
      m.tz += ((m.tz - q.z) / f) * (room - f) * 0.4
    }
  }
  m.tx = clamp(m.tx, -8.4, 8.4)
  // never too far ahead: he looks along the line
  const line = g.line(m.team) - 0.45
  if (m.tz * d > line) m.tz = line * d
  m.fast = m.far(m.tx, m.tz) > 3.2 || run > 0.55 || m.z * d > line + 0.3
}
/** The others have it: one goes to the ball, one stands behind him, one stays with a man, and one waits in front for the ball. */
function roles(g: Match, m: Man) {
  const { ball } = g,
    d = g.dir(m.team),
    own = -d * PITCH.z,
    mine = g.men.filter((q) => q.team === m.team && !q.keeper),
    hero = g.hero && !g.auto && g.hero.team === m.team ? g.hero : null,
    // whoever is played by somebody does what he likes: only near the ball he counts
    first = hero && hero.stun <= 0 && hero.far(ball.x, ball.z) < 2.4 ? hero : [...mine].filter((q) => q !== hero).sort((a, b) => cost(a) - cost(b))[0],
    l = Math.hypot(ball.x, own - ball.z) || 1,
    far = Math.min(4.4, l * 0.5),
    [cx, cz] = [ball.x - (ball.x / l) * far, ball.z + ((own - ball.z) / l) * far],
    rest = mine.filter((q) => q !== first && q !== hero),
    second = [...rest].sort((a, b) => a.far(cx, cz) - +(a.role === 'cover') - b.far(cx, cz) + +(b.role === 'cover'))[0],
    left = rest.filter((q) => q !== second).sort((a, b) => a.z * d - +(a.role === 'mark') * 1.5 - b.z * d + +(b.role === 'mark') * 1.5)
  function cost(q: Man) {
    // whoever stands behind the ball is there sooner than whoever has to run back
    return q.far(ball.x, ball.z) + (q.stun > 0 ? 6 : 0) + ((q.z - ball.z) * d > 0 ? 1.2 : 0) - +(q.role === 'press') * 1.1
  }
  m.role = m === first ? 'press' : m === second ? 'cover' : m === left[left.length - 1] && left.length > 1 ? 'wait' : 'mark'
  return [cx, cz] as const
}
function defend(g: Match, m: Man) {
  const { ball } = g,
    d = g.dir(m.team),
    own = -d * PITCH.z,
    o = g.owner,
    [cx, cz] = roles(g, m),
    goal = Math.hypot(ball.x, own - ball.z) || 1
  if (m.role === 'press' && o && !g.held) {
    // he stands in his way, at arm's length, and only goes in when it is worth it
    const [gx, gz] = [-ball.x / goal, (own - ball.z) / goal],
      far = m.far(ball.x, ball.z),
      between = (m.x - ball.x) * gx + (m.z - ball.z) * gz > 0.2,
      goes = between && (g.open || o.had > 2.4 || goal < 5),
      off = goes ? 0.3 : 1.2,
      dares = g.nerve(m)
    m.tx = ball.x + gx * off + o.vx * 0.3
    m.tz = ball.z + gz * off + o.vz * 0.3
    m.fast = far > 1.3 || o.speed > m.run * 0.8
    // a ball that rolls free is an invitation, if he sees it
    if (g.open && far < 1.6 && g.dice() < 0.4 * dares) g.tackle(m)
    else if (goes && far < 1.1 && g.dice() < (goal < 5 ? 0.22 : 0.1) * dares) g.tackle(m)
    // he is past him: the last thing he can do
    else if (!between && far < 2.4 && far > 1.1 && m.speed > 2.5 && g.dice() < (goal < 7 ? 0.16 : 0.05) * dares) g.tackle(m, true)
    return
  }
  if (m.role === 'press') {
    ;[m.tx, m.tz] = g.held ? [ball.x * 0.5, ball.z + (own > ball.z ? 5 : -5)] : meet(g, m)
    m.fast = true
  } else if (m.role === 'cover') {
    // behind him, on the way to the goal: whoever gets past the first one meets the second
    ;[m.tx, m.tz] = [cx, cz]
    m.fast = m.far(cx, cz) > 1.6 || (m.z - ball.z) * d > -1
  } else if (m.role === 'wait') {
    // far from the ball, where he can be found as soon as they have it
    m.tx = clamp(-Math.sign(ball.x || m.x || 1) * 3.6 + 0.8 * Math.sin(g.left * 0.7 + m.who.seed), -7, 7)
    m.tz = clamp(ball.z * d + 1.5, -3.5, 5) * d
    m.fast = m.far(m.tx, m.tz) > 4
  } else {
    // with the one who is most dangerous, on the side of his own goal
    const free = g.others(m).filter((q) => !q.keeper && q !== o).sort((a, b) => a.z * d + Math.abs(a.x) * 0.15 - b.z * d - Math.abs(b.x) * 0.15),
      q = free.find((q) => q.far(cx, cz) > 2.4) ?? free[0]
    if (!q) return
    const l = Math.hypot(q.x, own - q.z) || 1
    m.tx = q.x - (q.x / l) * 1.2 + (ball.x - q.x) * 0.14
    m.tz = q.z + ((own - q.z) / l) * 1.2 + (ball.z - q.z) * 0.08
    // and never drawn up to the ball: behind him is the goal
    const deep = Math.max(ball.z * d - 6, -10)
    if (m.tz * d > deep) m.tz = deep * d
    m.fast = m.far(m.tx, m.tz) > 2 || (m.z - q.z) * d > 0
  }
  // one of them is enough at the ball: the others keep away from it, and from each other
  const f = Math.hypot(m.tx - ball.x, m.tz - ball.z) || 1
  if (m.role !== 'press' && f < 2.8) {
    m.tx = ball.x + ((m.tx - ball.x) / f) * 2.8
    m.tz = ball.z + ((m.tz - ball.z) / f) * 2.8
  }
  m.tx = clamp(m.tx, -8.2, 8.2)
  m.tz = clamp(m.tz, -10.4, 10.4)
}
/** He has the ball. */
function carry(g: Match, m: Man) {
  const d = g.dir(m.team),
    [gx, gz] = [0, d * PITCH.z],
    far = m.far(gx, gz),
    foes = g.others(m).filter((q) => !q.keeper && q.stun <= 0)
  let near = 99,
    who = foes[0]
  for (const q of foes) {
    const f = q.far(m.x + Math.sin(m.face) * 0.4, m.z + Math.cos(m.face) * 0.4)
    if (f < near) [near, who] = [f, q]
  }
  // his special thing, when it is worth it
  if (g.powers[m.team] >= 1 && m.had > 0.4 && m.z * d > -4 && (near < 2.5 || far < 9) && (m !== g.hero || g.auto)) g.special(m)
  if (m.think <= 0 && !m.doing && m.stun <= 0 && m.had > 0.35 && !g.air) {
    m.think = 0.22 + 0.18 * g.dice() + 0.25 * (1 - g.nerve(m))
    const open = 1 - Math.abs(m.x) / 9,
      free = near > 1.3 ? 1 : 0.55
    if (far < 8.2 && g.dice() < (g.lane(m, 0, gz) < 0.5 ? 0.1 : 1.4) * (0.12 + (0.75 * (8.2 - far)) / 8.2 + 0.14 * open) * free + (m.fury > 0 ? 0.4 : 0)) {
      g.shoot(m, g.corner(m, { x: 0 }), clamp(0.35 + far * 0.055 + 0.12 * g.stray(), 0.3, 0.95))
      return
    }
    // under pressure he looks for somebody, and without it he runs on
    const to = g.mate(m, 0, d * 0.7),
      wants = m.fury > 0 ? 0 : to && g.crosses(m, to.to.x, to.to.z) ? 0.6 : near < 1.6 ? 0.5 + 0.35 * m.skill('passing') : near < 2.8 ? 0.22 : m.had > 1.8 ? 0.2 * m.skill('passing') : 0.03
    if (near < 1.9 && near > 0.6 && g.dice() < 0.24 * m.skill('dribbling')) g.trick(m)
    else if (to && to.good > 1 && g.dice() < wants) {
      g.pass(m, to.to, to.high)
      return
    }
  }
  // towards the goal, around whoever stands there
  let [x, z] = [gx - m.x, gz - m.z]
  const l = Math.hypot(x, z) || 1
  x /= l
  z /= l
  for (const q of foes) {
    const [dx, dz] = [q.x - m.x, q.z - m.z],
      f = Math.hypot(dx, dz)
    if (f > 3.2 || dx * x + dz * z < -0.2) continue
    // past him on the side where there is more room, in a bow
    const side = Math.sign(x * dz - z * dx) || 1,
      k = ((3.2 - f) / 3.2) * 2.2,
      [px, pz] = [-z * side, x * side]
    x -= px * k
    z -= pz * k
  }
  // and never over the line
  if (Math.abs(m.x) > 7.2) x -= Math.sign(m.x) * (Math.abs(m.x) - 7.2) * 1.4
  if (m.z * d > 9.4 && Math.abs(m.x) > 1.6) {
    x -= Math.sign(m.x) * 1.5
    z = -d * 0.2
  }
  const n = Math.hypot(x, z) || 1,
    v = (near > 2.6 ? m.sprint * 0.8 : m.run) * (m.fury > 0 ? 1.25 : 1) * (m.safe > 0 ? 1.15 : 1) * (0.85 + 0.15 * g.nerve(m))
  m.wx = (x / n) * v
  m.wz = (z / n) * v
  void who
}
/** Out of the way of a dead ball, as far as the others have to be. */
export function away(g: Match, m: Man, p: Piece) {
  if (m.team === p.team) return
  const far = p.what === 'throwin' ? 2 : 2.8,
    d = m.far(p.x, p.z)
  if (d >= far + 0.2) return
  const k = 2.4 * (far + 0.2 - d) + 0.4
  m.wx += ((m.x - p.x) / (d || 1)) * k
  m.wz += ((m.z - p.z) / (d || 1)) * k
  void g
}
/** Where he goes while the ball is dead. */
export function place(g: Match, m: Man, p: Piece, secs: number) {
  const d = g.dir(m.team),
    mine = p.team === m.team,
    end = Math.sign(p.z) * PITCH.z,
    into = -Math.sign(p.z)
  if (m.keeper) {
    go(m, clamp(p.x * 0.09, -0.8, 0.8), -d * (PITCH.z - 0.55), 2.6, 0.1)
    return
  }
  m.think -= secs
  if (m.think <= 0) {
    m.think = 0.3 + 0.2 * g.dice()
    m.fast = false
    if (p.what === 'corner') {
      // three or four in front of the goal, each at a place of his own, and one of the others beside each of them
      const spots = [[0.55, 1.7], [-1.5, 2.4], [0.2, 4], [-3.6, 5.6]] as const,
        those = g.men.filter((q) => q.team === p.team && !q.keeper && q !== p.by),
        side = Math.sign(p.x)
      if (mine) {
        const [x, z] = spots[those.indexOf(m) % 4]
        ;[m.tx, m.tz] = [x * side + 0.5 * Math.sin(g.left * 2 + p.t * 2.2 + m.who.seed), end + into * (z + 0.4 * Math.sin(p.t * 3 + m.who.seed))]
      } else {
        const own = g.men.filter((q) => q.team === m.team && !q.keeper),
          i = own.indexOf(m)
        if (i < those.length) [m.tx, m.tz] = [those[i].x * 0.9, those[i].z - into * 0.6]
        else [m.tx, m.tz] = [1.5 * side, end + into * 1]
      }
    } else if (mine) support(g, m)
    else defend(g, m)
    // far from the goal of whoever begins there
    if (p.what === 'goalkick' && !mine && Math.abs(m.tz - end) < 6.5) m.tz = end + into * 6.5
    m.fast = m.far(m.tx, m.tz) > 3
  }
  go(m, m.tx, m.tz, m.fast ? m.sprint * 0.85 : m.run)
  away(g, m, p)
}
function keeper(g: Match, m: Man, secs: number) {
  const { ball } = g,
    d = g.dir(m.team),
    own = -d * PITCH.z,
    dive = m.doing?.name === 'dive' ? m.doing : null
  if (dive) {
    // off with one leg, and then he only slides
    const side = Math.cos(m.face) * (dive.left ? 1 : -1)
    m.wx = dive.t < 0.42 ? side * m.tx : 0
    m.wz = 0
    return
  }
  if (g.owner === m) {
    m.wx = m.wz = 0
    if (m.had < 1.1 || m.doing?.name === 'throw' || m.doing?.name === 'dive') return
    // to whoever stands alone, else far away
    const to = g.mate(m, 0, d * 0.5)
    if (to && (to.good > 1.7 || m.had > 2.5)) g.pass(m, to.to, to.high || m.far(to.to.x, to.to.z) > 6)
    else if (m.had > 2.5) g.launch(m, 0, d, 0.7)
    return
  }
  if (m.busy && m.doing?.name !== 'hold') return
  // does it come at the goal?
  const towards = Math.sign(ball.vz) === Math.sign(own) && Math.abs(ball.z) < Math.abs(m.z) + 0.1,
    t = towards ? Math.abs((m.z - ball.z) / (ball.vz || 1e-3)) : 9,
    x = ball.x + ball.vx * t,
    y = ball.y + ball.vy * t - 4.9 * t * t
  if (!g.owner && towards && t < 0.9 && Math.abs(ball.vz) > 4 && Math.abs(x) < PITCH.goal + 0.5) {
    m.think -= secs
    if (m.think > 0) return
    const by = x - m.x
    // too far for his body, near enough for his hands
    if (Math.abs(by) > 0.4 && t < 0.42) {
      const left = by * Math.cos(m.face) > 0
      m.act('dive', left, clamp((Math.max(0.1, y) - 0.2) / 1.1, 0, 1))
      m.face = -own > 0 ? 0 : Math.PI
      m.tx = clamp((Math.abs(by) - 0.7) / 0.24, 0.4, 3.2 + 1.2 * m.skill('defending'))
      m.wait = 1
    } else if (Math.abs(by) <= 0.4 && t < 0.2 && y < 0.7) m.act('scoop')
    else go(m, x, m.z, 3.4, 0.02)
    return
  }
  // seeing it takes him a moment
  // and when the next goal wins, his knees shake
  m.think = (g.golden ? 0.36 : 0.27) - 0.12 * m.skill('defending') + 0.08 * g.dice() + 0.1 * (1 - g.nerve(m))
  const o = g.owner,
    box = Math.abs(ball.z - own) < 3.3 && Math.abs(ball.x) < 3.5,
    foe = Math.min(...g.others(m).map((q) => q.far(ball.x, ball.z)))
  // a loose one before his goal is his, if he is there first
  if (box && !o && ball.y < 1.3 && ball.speed < 7 && m.far(ball.x, ball.z) < foe + 0.7) return go(m, ...meet(g, m), m.sprint, 0.05)
  if (o && o.team !== m.team) {
    const l = m.far(ball.x, ball.z),
      goal = Math.hypot(ball.x, ball.z - own),
      // nobody of his own is between them any more
      alone = !g.men.some((q) => q.team === m.team && !q.keeper && q.stun <= 0 && Math.abs(q.z - own) < Math.abs(o.z - own) && Math.abs(q.x - o.x) < 1.6)
    // at his feet: he throws himself on it
    if (l < 1.15 && box && m.wait <= 0 && g.dice() < (g.open ? 0.3 : 0.09) * (0.4 + 0.6 * g.nerve(m))) {
      g.smother(m)
      return
    }
    // out, to make the goal small
    if ((alone && goal < 6.5) || goal < 3) {
      const k = clamp(goal * 0.5, 0.7, 3)
      return go(m, clamp((ball.x / goal) * k, -1.7, 1.7), own + ((ball.z - own) / goal) * k, m.run * 1.15, 0.05)
    }
  }
  // on the line from the ball to the middle of the goal, further out when it is far away
  const [bx, bz] = [ball.x, ball.z - own],
    l = Math.hypot(bx, bz) || 1,
    out = clamp(l * 0.14, 0.5, 1.9)
  go(m, clamp((bx / l) * out * 1.2, -1.35, 1.35), own + (bz / l) * out, l < 8 ? 3 : 2, 0.06)
}
