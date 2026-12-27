/** Past somebody with the ball: which trick, and to which side. */
import type { Skill } from '../world/moves/skills'
import { type Man, turned } from './man'
import type { Match } from './match'

export type Trick = Extract<Skill, 'stepover' | 'croqueta' | 'roulette' | 'flick'>
/** `way` = where somebody steers, or nothing: then he chooses himself. */
export function choose(g: Match, m: Man, way: number | null): { name: Trick; left: boolean } {
  // whoever stands nearest in front of him
  let foe: Man | null = null,
    near = 2.6
  for (const q of g.others(m)) {
    const d = q.far(m.x, m.z)
    if (d < near && q.stun <= 0 && Math.cos(turned(Math.atan2(q.x - m.x, q.z - m.z) - m.face)) > 0.2) [foe, near] = [q, d]
  }
  // away from him
  const side = foe ? turned(Math.atan2(foe.x - m.x, foe.z - m.z) - m.face) < 0 : g.dice() < 0.5
  if (way !== null) {
    const by = turned(way - m.face)
    if (Math.abs(by) > 2.1) return { name: 'roulette', left: by > 0 }
    if (Math.abs(by) > 0.6) return { name: 'croqueta', left: by > 0 }
    return { name: 'stepover', left: side }
  }
  const k = g.dice()
  if (foe && near > 0.7 && near < 1.7 && m.speed < 3.4 && k < 0.16 + 0.2 * m.skill('dribbling')) return { name: 'flick', left: m.foot === 'left' }
  return { name: k < 0.62 ? 'croqueta' : k < 0.84 ? 'stepover' : 'roulette', left: side }
}
