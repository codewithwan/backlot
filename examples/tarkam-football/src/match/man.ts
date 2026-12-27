/** One of the ten in a match, as numbers: where he is, what he can do, and what he is doing. */
import { type Leg, PLAYERS, type Player, TEAMS } from '../players'
import { lookOf } from '../world/looks'
import { ACTS, type Act } from '../world/moves/acts'

export const turned = (a: number) => {
  const k = (a + Math.PI) % (Math.PI * 2)
  return (k < 0 ? k + Math.PI * 2 : k) - Math.PI
}
export type Doing = { name: Act; t: number; left: boolean; hard: number; /** The moment it is about has come. */ done: boolean }

export class Man {
  x = 0
  z = 0
  vx = 0
  vz = 0
  /** Where he looks: 0 = towards +z. */
  face = 0
  /** Where he wants to go, as a speed. */
  wx = 0
  wz = 0
  doing: Doing | null = null
  /** So long he can not take the ball, can not do anything, and can not lose it. */
  off = 0
  stun = 0
  safe = 0
  /** So long until his next trick or tackle. */
  wait = 0
  /** How long he has had the ball. */
  had = 0
  /** For whoever thinks for him: when next, and where to. */
  think = 0
  tx = 0
  tz = 0
  fast = false
  /** Where he throws himself at. */
  aim = 0
  /** With the ball at his feet: how long ago he touched it, and how long until he does it again. */
  since = 0
  tap = 0
  /** This touch was a long one: until the next one the ball lies free. */
  loose = false
  /** Breath, 0 to 1: a sprint takes it. */
  wind = 1
  /** So long he can do everything a little better. */
  fury = 0
  /** He throws himself at the ball: so long, and how fast. */
  leap = 0
  leapX = 0
  leapZ = 0
  /** He is glad. */
  glad = false
  /** What he does for his team right now, so that he does not change his mind all the time. */
  role: 'press' | 'cover' | 'mark' | 'wait' = 'mark'
  /** So long since somebody ran into him, or he into somebody. */
  bumped = 0
  readonly team: 0 | 1
  readonly keeper: boolean
  readonly run: number
  readonly sprint: number
  readonly foot: Leg
  constructor(readonly who: Player) {
    const l = lookOf(who.id)
    this.team = TEAMS.findIndex((t) => t.id === who.team) as 0 | 1
    this.keeper = who.position === 'keeper'
    this.run = l.run * 1.06
    this.sprint = l.sprint
    this.foot = who.foot
  }
  /** 0 to 1. */
  skill = (s: keyof Player['stats']) => this.who.stats[s] / 100
  get speed() {
    return Math.hypot(this.vx, this.vz)
  }
  /** He can do nothing else right now. A trick is no reason: out of it he may shoot. */
  get busy() {
    return this.stun > 0 || (!!this.doing && !ACTS[this.doing.name].free)
  }
  far = (x: number, z: number) => Math.hypot(this.x - x, this.z - z)
  act(name: Act, left = false, hard = 1) {
    this.doing = { name, t: 0, left, hard, done: false }
  }
  /** Goes on by so many seconds. True in the step in which the foot is at the ball. */
  step(secs: number): boolean {
    for (const n of ['off', 'stun', 'safe', 'wait', 'fury', 'bumped'] as const) this[n] = Math.max(0, this[n] - secs)
    const d = this.doing
    let now = false
    if (d) {
      d.t += secs
      if (!d.done && d.t >= ACTS[d.name].hit) now = d.done = true
      if (d.t >= ACTS[d.name].secs) this.doing = null
    }
    return now
  }
  /** Nobody starts or stops at once. */
  move(secs: number, look: number | null) {
    // off at once, and it takes him a little longer to stop: then he slides on the dust
    const slows = Math.hypot(this.wx, this.wz) < this.speed * 0.7,
      k = 1 - Math.exp(-(this.stun > 0 ? 3 : slows ? 6 : 8.5) * secs)
    if (this.leap > 0) {
      this.leap -= secs
      this.wx = this.vx = this.leapX
      this.wz = this.vz = this.leapZ
    }
    this.vx += (this.wx - this.vx) * k
    this.vz += (this.wz - this.vz) * k
    this.x += this.vx * secs
    this.z += this.vz * secs
    const to = look ?? (this.speed > 0.35 ? Math.atan2(this.vx, this.vz) : this.face),
      by = turned(to - this.face)
    this.face = turned(this.face + Math.sign(by) * Math.min(Math.abs(by), (2 + (this.doing ? 18 : 9) * Math.min(1, Math.abs(by))) * secs))
  }
}
export const everybody = () => PLAYERS.map((p) => new Man(p))
