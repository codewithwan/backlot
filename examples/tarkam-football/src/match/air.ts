/** A ball in the air: who goes for it with his head or over his own head, and how somebody takes it down. */
import { ACTS } from '../world/moves/acts'
import { type Flight, PITCH, ROUND } from './ball'
import { type Man, turned } from './man'
import type { Match } from './match'
import values from '../values.json'

const FALL = 9.8,
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** Where each of them meets the ball, in metres: how high, how much to both sides of that, and how far ahead of him. */
const MEETS = {
  overhead: { high: 1.12, room: 0.34, ahead: -0.04 },
  nod: { high: 1.36, room: 0.26, ahead: 0.16 },
} as const
type Air = keyof typeof MEETS
/** The air holds it back, a light one more. `s` = for how long it would have to fly at its first pace to come as far, `falls` = how deep it falls meanwhile. */
function held({ kind }: Flight, v: number, t: number) {
  const k = values.ball[kind].drag * v * 0.92 + 1e-4,
    s = (1 - Math.exp(-k * t)) / k
  return { s, falls: (FALL * (t - s)) / k + (FALL * t) / 120 }
}
/** Where the ball will be in so many seconds, as long as it flies. */
export function soon({ ball }: Match, t: number) {
  const { s, falls } = held(ball, Math.hypot(ball.vx, ball.vy, ball.vz), t)
  return { x: ball.x + ball.vx * s, y: ball.y + ball.vy * s - falls, z: ball.z + ball.vz * s }
}
/** How fast it has to go so that it is so far away, and so high, after so many seconds. */
export function sends(ball: Flight, [x, y, z]: readonly [number, number, number], t: number) {
  let [vx, vy, vz] = [(x - ball.x) / t, (y - ball.y) / t + (FALL / 2) * t, (z - ball.z) / t]
  for (let i = 0; i < 5; i++) {
    const { s, falls } = held(ball, Math.hypot(vx, vy, vz), t)
    vx = (x - ball.x) / s
    vz = (z - ball.z) / s
    vy = (y - ball.y + falls) / s
  }
  return { vx, vy, vz }
}
/** Whether he can get it that way if he begins now, or a moment later. */
function meets(g: Match, m: Man, how: Air, later = 0) {
  const at = soon(g, ACTS[how].hit + later),
    { high, room } = MEETS[how]
  return Math.abs(at.y - high) < room && m.far(at.x, at.z) < 0.62
}
/** Somebody whom it is near goes up for it. `wants` = he plays himself, and holds the button. */
export function up(g: Match, m: Man, wants: boolean, dares: number) {
  const { ball } = g,
    gz = g.dir(m.team) * PITCH.z,
    far = m.far(0, gz)
  if (m.keeper || m.busy || m.off > 0 || ball.y < 0.5 || far > 8.2) return
  const away = Math.abs(turned(Math.atan2(-m.x, gz - m.z) - m.face)),
    overhead = meets(g, m, 'overhead'),
    nod = meets(g, m, 'nod')
  if (!overhead && !nod) return
  if (!wants && g.dice() > dares) return
  // whoever likes to show what he can lets it fall a little further
  if (!wants && !overhead && m.skill('dribbling') > 0.6 && [0.03, 0.06, 0.1].some((l) => meets(g, m, 'overhead', l))) return
  // with his back to the goal there is only one way, and some do it whenever they can
  const how: Air = overhead && (!nod || away > 1.1 || g.dice() < 0.8 * m.skill('dribbling')) ? 'overhead' : nod ? 'nod' : 'overhead'
  // a light ball hurts nobody: with that one he dares more
  if (how === 'overhead' && !wants && g.dice() > (ball.kind === 'plastic' ? 0.3 : 0.08) + 0.42 * m.skill('dribbling')) return
  m.act(how, m.foot === 'left', 1)
  m.aim = Math.atan2(-m.x, gz - m.z) + (how === 'overhead' ? Math.PI : 0)
  m.off = ACTS[how].secs
}
/** On his way up he moves so that the ball is where his foot or his head comes. */
export function under(g: Match, m: Man) {
  const d = m.doing!,
    how = d.name as Air,
    left = ACTS[how].hit - d.t
  if (left <= 0) {
    m.wx *= 0.8
    m.wz *= 0.8
    return m.aim
  }
  const at = soon(g, left),
    { ahead } = MEETS[how],
    [dx, dz] = [at.x - Math.sin(m.aim) * ahead - m.x, at.z - Math.cos(m.aim) * ahead - m.z],
    far = Math.hypot(dx, dz),
    v = Math.min(3.4, far / Math.max(left, 0.05))
  m.wx = far > 0.01 ? (dx / far) * v : 0
  m.wz = far > 0.01 ? (dz / far) * v : 0
  return m.aim
}
/** The moment he should have it. */
export function strike(g: Match, m: Man) {
  const { ball } = g,
    how = m.doing!.name as Air
  if (g.owner || g.phase !== 'play' || m.far(ball.x, ball.z) > 0.6 || Math.abs(ball.y - MEETS[how].high) > 0.55) return
  const gz = g.dir(m.team) * PITCH.z,
    // who hits it in the air can not look where the keeper stands
    gx = (g.dice() < 0.35 ? g.corner(m, { x: 0 }) : (g.dice() * 2 - 1) * 0.9) * (PITCH.goal - 0.2),
    far = Math.hypot(gx - ball.x, gz - ball.z),
    good = m.skill('shooting') * (how === 'nod' ? 0.75 : 0.95),
    a = Math.atan2(gx - ball.x, gz - ball.z) + g.stray() * (how === 'nod' ? 0.09 + 0.16 * (1 - good) : 0.12 + 0.24 * (1 - good)),
    v = how === 'nod' ? 6 + 1.8 * m.skill('strength') : 9.4 + 2.2 * good,
    t = far / (v * 0.9),
    // a header goes down, and a overhead hard and straight
    high = how === 'nod' ? 0.35 + 0.5 * g.dice() : 0.55 + 0.75 * g.dice() + 0.3 * g.stray()
  g.sent(m, { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: clamp((Math.max(ROUND, high) - ball.y) / t + (FALL / 2) * t, -4, 5) }, how)
}
/** It comes to him through the air: with what does he take it, and how does it leave him? */
export function takes(m: Man, y: number): { name: 'chest' | 'thigh'; vy: number } | null {
  if (y < 0.42) return null
  return y > 0.72 ? { name: 'chest', vy: 0.7 } : { name: 'thigh', vy: 1.1 }
}
