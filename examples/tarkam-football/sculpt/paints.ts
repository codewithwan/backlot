/** Colours: read from the game, mixed, and the ones of a team. */
import values from '../src/values.json'
import type { TeamId } from '../src/players'
import type { Colour } from './skin'

export const hex = (s: string): Colour => [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as Colour
export const mixed = (a: Colour, b: Colour, k: number): Colour => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
export type Paints = Record<'shirt' | 'second' | 'trim' | 'number' | 'pants' | 'socks', Colour>
export function paintsOf(team: TeamId, keeper: boolean): Paints {
  const v = values[team],
    p = Object.fromEntries(Object.entries(v).map(([k, c]) => [k, hex(c)])) as Paints & { keeper: Colour }
  return keeper ? { ...p, shirt: p.keeper, second: mixed(p.keeper, [0, 0, 0], 0.18), trim: hex('#23262b'), number: hex('#fff6de'), pants: hex('#2b2e38'), socks: p.keeper } : p
}
