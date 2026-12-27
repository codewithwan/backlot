/** Who plays: every player as plain data, and how good somebody is at his position. Nothing of three.js in here, so it can be tested and saved. */

/** What is measured, 1 to 99, in the order of the card. */
export const STATS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'strength'] as const
export type Stat = (typeof STATS)[number]
export type Stats = Record<Stat, number>
export type Position = 'keeper' | 'defender' | 'midfielder' | 'winger' | 'striker'
export type Team = { id: string; /** Name of the village side. */ name: string; /** Who paid for the shirts. */ sponsor: string }
export const TEAMS = [
  { id: 'rawa', name: 'Rawa Belut', sponsor: 'WARUNG BU SRI' },
  { id: 'kebon', name: 'Kebon Jambu', sponsor: 'BENGKEL JAYA' },
] as const satisfies readonly Team[]
export type TeamId = (typeof TEAMS)[number]['id']
/** The foot he trusts. With the other one he shoots softer and less straight, unless it is "both": both. */
export type Leg = 'right' | 'left' | 'both'
export type Player = {
  /** Also the name of his body in public/assets/players. */ id: string
  team: TeamId
  /** On his back. */ number: number
  /** What chance made of him: the same number is always the same man. What is his own on top of that stands in world/looks.ts. */ seed: number
  name: string
  age: number
  position: Position
  foot: Leg
  /** How well he plays with a ball of thin plastic, 1 to 99: it is light, flies crooked, and jumps away. */ plastic: number
  /** What he wears on his feet, as it stands on the card: as he comes. */ shoes: string
  /** His own special move. */ trick: string
  stats: Stats
}
/** How much each thing counts at a position. Every row adds up to 1. */
export const WEIGHTS: Record<Position, Stats> = {
  keeper: { pace: 0.05, shooting: 0.05, passing: 0.1, dribbling: 0.05, defending: 0.5, strength: 0.25 },
  defender: { pace: 0.1, shooting: 0.05, passing: 0.1, dribbling: 0.05, defending: 0.4, strength: 0.3 },
  midfielder: { pace: 0.1, shooting: 0.2, passing: 0.3, dribbling: 0.15, defending: 0.1, strength: 0.15 },
  winger: { pace: 0.35, shooting: 0.1, passing: 0.2, dribbling: 0.25, defending: 0.05, strength: 0.05 },
  striker: { pace: 0.25, shooting: 0.35, passing: 0.05, dribbling: 0.25, defending: 0.02, strength: 0.08 },
}
/** The one large number on the card, 1 to 99: what he can do, weighed by what his position needs. */
export function rating({ position, stats }: Pick<Player, 'position' | 'stats'>) {
  const by = WEIGHTS[position],
    sum = STATS.reduce((n, s) => n + stats[s] * by[s], 0)
  return Math.max(1, Math.min(99, Math.round(sum)))
}
const stats = (pace: number, shooting: number, passing: number, dribbling: number, defending: number, strength: number): Stats => ({ pace, shooting, passing, dribbling, defending, strength })
export const PLAYERS: readonly Player[] = [
  { id: 'ujang', team: 'rawa', number: 10, seed: 1, name: 'Ujang', age: 11, position: 'striker', foot: 'both', plastic: 91, shoes: 'Barefoot', trick: 'Eel Dribble', stats: stats(88, 74, 58, 86, 31, 45) },
  { id: 'udin', team: 'rawa', number: 4, seed: 2, name: 'Udin', age: 11, position: 'defender', foot: 'right', plastic: 57, shoes: 'Worn-out shoes', trick: 'Brick Wall', stats: stats(38, 66, 60, 35, 88, 91) },
  { id: 'togar', team: 'rawa', number: 8, seed: 3, name: 'Togar', age: 13, position: 'midfielder', foot: 'right', plastic: 64, shoes: 'Torn shoes', trick: 'Thunder Shot', stats: stats(66, 92, 78, 62, 70, 85) },
  { id: 'slamet', team: 'rawa', number: 1, seed: 4, name: 'Slamet', age: 13, position: 'keeper', foot: 'right', plastic: 72, shoes: 'Football boots', trick: 'Chicken Catch', stats: stats(48, 55, 63, 30, 86, 68) },
  { id: 'epen', team: 'rawa', number: 7, seed: 5, name: 'Epen', age: 12, position: 'winger', foot: 'left', plastic: 83, shoes: 'Football boots', trick: 'Wind Runner', stats: stats(95, 70, 74, 84, 42, 66) },
  { id: 'cecep', team: 'kebon', number: 1, seed: 11, name: 'Cecep', age: 12, position: 'keeper', foot: 'left', plastic: 78, shoes: 'Football boots', trick: 'Sticky Hands', stats: stats(55, 48, 58, 40, 82, 70) },
  { id: 'made', team: 'kebon', number: 5, seed: 12, name: 'Made', age: 12, position: 'defender', foot: 'right', plastic: 60, shoes: 'Football boots', trick: 'Clean Sweep', stats: stats(60, 58, 64, 44, 84, 82) },
  { id: 'rizal', team: 'kebon', number: 6, seed: 13, name: 'Rizal', age: 11, position: 'midfielder', foot: 'both', plastic: 86, shoes: 'Football boots', trick: 'Kite Pass', stats: stats(64, 76, 90, 72, 60, 65) },
  { id: 'baso', team: 'kebon', number: 11, seed: 14, name: 'Baso', age: 10, position: 'winger', foot: 'left', plastic: 94, shoes: 'Barefoot', trick: 'Sea Breeze', stats: stats(90, 62, 70, 82, 38, 52) },
  { id: 'jali', team: 'kebon', number: 9, seed: 15, name: 'Jali', age: 13, position: 'striker', foot: 'right', plastic: 69, shoes: 'Football boots', trick: 'Coconut Header', stats: stats(70, 87, 55, 68, 40, 88) },
]
