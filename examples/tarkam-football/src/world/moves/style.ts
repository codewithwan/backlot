/** What is his alone: how somebody stands, and how he is glad. Running and shooting are the same for all, only stronger or weaker. */
import type { Pose } from '../body/pose'
import type { Reach } from '../body/rig'
import { baso, cecep, epen, jali, made, rizal, slamet, togar, udin } from './others'
import { ujang } from './ujang'

export type Style = {
  stand: (p: Pose, t: number) => void
  cheer: (p: Pose, t: number) => void
  /** From where his hands are told their place: left and right, while he stands and while he is glad. */
  reach: { stand: readonly [Reach, Reach]; cheer: readonly [Reach, Reach] }
  /** How long the joy takes before it begins again. */ long: number
  /** How strongly arms and hips move when he runs. */ swing: number
}
const STYLES: Record<string, Style> = { ujang, udin, togar, slamet, epen, cecep, made, rizal, baso, jali }
export const styleOf = (id: string): Style => STYLES[id] ?? ujang
