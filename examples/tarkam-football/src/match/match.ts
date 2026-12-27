/** A match in the street: five against five, with throw-ins, corners, goal kicks and offside. Only numbers, so that a whole match can be played in a test. */
import values from '../values.json'
import type { Kind } from '../world/ball'
import { beat } from '../world/moves/gait'
import { LEANS, type Skill, WITH_BALL } from '../world/moves/skills'
import { sends, strike, takes, under, up } from './air'
import { Flight, PITCH, ROUND, speedFor } from './ball'
import { everybody, type Man, turned } from './man'
import { away, mind, place } from './mind'
import { choose, type Trick } from './tricks'
import { deep } from './wet'

/** What somebody wants who plays himself. The way is one of the world, never longer than 1. */
export type Wish = { x: number; z: number; sprint: boolean; /** The button for a shot is down. Without the ball: he goes after it, and takes it. */ shoot: boolean; pass: boolean; trick: boolean; /** His own special thing. */ special: boolean }
export const nothing = (): Wish => ({ x: 0, z: 0, sprint: false, shoot: false, pass: false, trick: false, special: false })
export type News =
  | { what: 'kick' | 'pass' | 'tackle' | 'save' | 'post' | 'tyre' | 'bounce' | 'bump'; x: number; z: number; hard: number }
  | { what: 'special'; who: Man }
  /** A trick begins, and somebody fell for it. */
  | { what: 'skill' | 'trick'; who: Man; how: Skill }
  /** With his head, or over it. */
  | { what: 'overhead' | 'nod'; who: Man }
  /** Somebody beside the field throws the ball back, somebody takes it out of the air. */
  | { what: 'back' | 'tamed' | 'slip'; x: number; z: number }
  /** Somebody took the ball away, or was too late. */
  | { what: 'won' | 'missed'; who: Man; from: Man }
  | { what: 'goal'; who: Man | null; team: 0 | 1 }
  /** The ball is dead, and `team` brings it back. */
  | { what: 'out'; piece: Kick; team: 0 | 1 }
  | { what: 'offside'; who: Man; /** Where the line was. */ line: number }
  | { what: 'whistle' | 'golden' | 'end' }
/** What a game goes on with when the ball was out: a throw from the side, a corner, a kick from the goal, or a free one. */
export type Kick = 'throwin' | 'corner' | 'goalkick' | 'freekick'
export type Piece = {
  what: Kick
  team: 0 | 1
  /** Where the ball lies, and who goes there. */ x: number
  z: number
  by: Man
  t: number
  /** Since when he stands there with it, and may begin. */ on: number
  /** From where it is thrown back, since when, and how long it flies. 0 = it still lies outside. */ from: readonly [number, number, number]
  fly: number
  long: number
}
/** `set` = the ball is dead until somebody has brought it back. */
export type Phase = 'ready' | 'play' | 'set' | 'goal' | 'end'

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

export class Match {
  readonly men = everybody()
  readonly ball: Flight
  score: [number, number] = [0, 0]
  left = values.play.secs
  /** It stands even at the end: the next goal wins. */
  golden = false
  phase: Phase = 'ready'
  /** How long this phase lasts already. */
  t = 0
  owner: Man | null = null
  /** Who touched it last, and who it is meant for. */
  last: Man | null = null
  to: Man | null = null
  /** A keeper has it in his arms. */
  held = false
  /** Out, a corner, a goal kick, or offside. */
  piece: Piece | null = null
  /** Nobody has to press anything: whoever you play thinks for himself, too. */
  auto = false
  /** Whoever has it stands and aims: a dead ball, or one in his arms. */
  get aims() {
    const { owner: o, piece: p } = this
    // whoever still lies on the ground with it gets up first
    if (o?.doing && (o.doing.name === 'dive' || o.doing.name === 'scoop')) return false
    return !!o && !this.kick && (this.phase === 'set' ? p!.on > 0 : this.phase === 'play' && this.held)
  }
  /** Whom somebody plays himself, and how long he holds the button already. */
  hero: Man | null = null
  charge = 0
  scorer: Man | null = null
  /** What each team has collected for the special thing, 0 to 1. */
  powers: [number, number] = [0.25, 0.25]
  get power() {
    return this.powers[this.you ?? 0]
  }
  set power(k: number) {
    this.powers[this.you ?? 0] = k
  }
  /** Whoever plays by himself gets it a little slower, so that yours comes first. */
  private gain(team: 0 | 1, by: number) {
    this.powers[team] = Math.min(1, this.powers[team] + by * (this.you !== null && team !== this.you ? 0.5 : 1))
  }
  news: News[] = []
  private seed: number
  private wish = nothing()
  private begins: 0 | 1
  /** Whom somebody has chosen: he has the ball first. */
  private first: Man | null
  constructor({ kind = 'plastic' as Kind, you = null as 0 | 1 | null, hero = '', seed = 1, wet = false } = {}) {
    this.ball = new Flight(kind)
    this.ball.wet = wet
    this.seed = seed * 7919 + 13
    this.you = you
    this.begins = you ?? 0
    this.first = this.men.find((m) => m.who.id === hero && !m.keeper) ?? null
    this.kickOff(this.begins)
  }
  readonly you: 0 | 1 | null
  /** The same match for the same number. */
  dice = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  /** Around nothing, seldom far away. */
  stray = () => this.dice() + this.dice() + this.dice() - 1.5
  /** Which way a team plays: whoever plays himself plays to the right, and that is -z. */
  dir = (team: 0 | 1) => (team === (this.you ?? 0) ? -1 : 1)
  /** How much of what he can do he shows, 0 to 1: whoever plays against somebody holds back, as far as `level` says. */
  nerve = (m: Man) => (this.you === null || m.team === this.you ? 1 : values.play.level)
  mates = (m: Man) => this.men.filter((q) => q.team === m.team && q !== m)
  others = (m: Man) => this.men.filter((q) => q.team !== m.team)
  nearest(team: 0 | 1, x: number, z: number, keeper = false) {
    let best = this.men[0],
      far = 1e9
    for (const m of this.men) {
      if (m.team !== team || (m.keeper && !keeper)) continue
      const d = m.far(x, z) + (m.stun > 0 ? 1 + m.stun * 4 : 0)
      if (d < far) [best, far] = [m, d]
    }
    return best
  }
  /** How good he is with this ball: thin plastic is a craft of its own. */
  touch = (m: Man) => (this.ball.kind === 'plastic' ? m.who.plastic / 100 : 0.8)

  private kickOff(team: 0 | 1) {
    this.phase = 'ready'
    this.t = 0
    this.owner = this.last = this.to = this.scorer = this.piece = null
    this.held = this.air = false
    this.charge = 0
    this.offs.clear()
    const at: Record<string, [number, number]> = { keeper: [0, 10.9], defender: [0.6, 7.2], midfielder: [-3.4, 4.4], winger: [4.6, 3.4], striker: [-0.6, 2.9] }
    const mine = this.first?.team === team ? this.first : this.men.find((m) => m.team === team && m.who.position === 'striker')!
    for (const m of this.men) {
      const d = this.dir(m.team),
        // whoever begins stands where the striker would, and he stands in his place
        [x, z] = at[m !== mine && m.team === team && m.who.position === 'striker' ? mine.who.position : m.who.position],
        first = m === mine
      // the others stay out of the circle
      const back = m.team === team ? z : Math.max(z, 4.2)
      Object.assign(m, { x: first ? 0 : -x * d, z: first ? -d * 0.45 : -back * d, vx: 0, vz: 0, wx: 0, wz: 0, off: 0, stun: 0, safe: 0, wait: 0, had: 0, doing: null, glad: false, think: 0, fury: 0, leap: 0, loose: false, tap: 0, wind: Math.min(1, m.wind + 0.4) })
      m.face = Math.atan2(-m.x * 0.3, d)
      if (first) {
        this.owner = m
        m.safe = 2
      }
    }
    this.ball.put(0, 0)
    if (this.you !== null) this.hero = team === this.you ? this.owner : this.nearest(this.you, 0, 0)
  }
  step(secs: number, wish: Wish = nothing()) {
    this.news.length = 0
    // a long picture is played in small pieces: the ball is fast
    const n = Math.ceil(secs / 0.0125)
    for (let i = 0; i < n; i++) this.tick(secs / n, wish, i === 0)
  }
  private tick(secs: number, wish: Wish, first: boolean) {
    const { ball, men } = this
    this.t += secs
    if (this.phase === 'ready' && this.t > 1.1) {
      this.phase = 'play'
      this.t = 0
      this.news.push({ what: 'whistle' })
    }
    if (this.phase === 'goal' && this.t > 6) {
      if (this.golden || Math.max(...this.score) >= values.play.goals) this.finish()
      else this.kickOff(this.scorer ? ((1 - this.scorer.team) as 0 | 1) : this.begins)
    }
    if (this.phase === 'play') {
      this.left -= secs
      if (this.left <= 0 && !this.golden) {
        if (this.score[0] !== this.score[1]) this.finish()
        else {
          this.golden = true
          this.news.push({ what: 'golden' })
        }
      }
    }
    if (first && (this.phase === 'play' || this.phase === 'set')) this.listen(wish)
    if (this.auto && first && this.you !== null) this.watch()
    for (const m of men) {
      if (this.phase === 'set') this.goes(m, secs)
      else if (this.phase !== 'play') this.idle(m)
      // a keeper who waits too long throws by himself
      else if (m !== this.hero || this.auto || (m.keeper && m.had > 6)) mind(this, m, secs)
      if (this.owner === m) m.had += secs
      else m.had = 0
      if (m.step(secs)) this.hits(m)
      this.walk(m, secs)
    }
    this.apart()
    if (this.phase === 'play' || this.phase === 'goal') this.roll(secs)
    else if (this.phase === 'set') this.bring(secs)
    else if (this.owner) this.lead(this.owner, secs)
    void ball
  }
  private finish() {
    this.phase = 'end'
    this.t = 0
    this.owner = null
    const won = this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1
    for (const m of this.men) {
      m.glad = m.team === won
      if (m.team !== won && won >= 0) this.sad(m)
    }
    this.news.push({ what: 'end' })
  }
  /** After a goal: one runs off with his arms wide and slides on his knees, his people come and jump around him, and the others can not believe it. */
  private idle(m: Man) {
    m.wx = m.wz = 0
    if (this.phase !== 'goal' || this.t < 0.35) return
    const { scorer: s, t } = this,
      i = this.men.indexOf(m) % 5
    if (!s) return
    if (m.team !== s.team) {
      // nobody of them stays where the others are glad
      const d = m.far(s.x, s.z)
      if (d < 3.2 && !m.doing) {
        m.wx = ((m.x - s.x) / (d || 1) - 0.8) * 1.5
        m.wz = ((m.z - s.z) / (d || 1)) * 1.5
      } else if (t > 0.5 + 0.17 * i && !m.busy) this.sad(m)
      return
    }
    const d = this.dir(s.team),
      free = !m.doing || m.doing.name === 'wings' || m.doing.name === 'hop'
    if (!free || m.stun > 0) return
    if (m === s) {
      const far = m.far(4.4, d * 6.6)
      if (m.glad) return
      if (far > 0.5 && t < 2.1) {
        if (!m.doing) m.act('wings', i % 2 > 0)
        const v = m.sprint * 0.95
        m.wx = ((4.4 - m.x) / far) * v
        m.wz = ((d * 6.6 - m.z) / far) * v
      } else if (m.doing?.name === 'wings' || !m.doing) {
        if (m.wait < 9 && m.speed > 1.5) {
          // one slides on his knees, the other one goes over backwards
          m.act((this.men.indexOf(m) + this.score[0]) % 2 ? 'flip' : 'knees')
          m.wait = 20
          m.aim = m.face
        } else m.glad = true
      }
      return
    }
    // his keeper is glad where he is
    const n = this.men.filter((q) => q.team === s.team && !q.keeper && q !== s).indexOf(m),
      // around him, and nobody between him and whoever looks on
      a = [-1.2, 1.2, 0.3][n] ?? 0,
      [gx, gz] = m.keeper ? [m.x, m.z] : [s.x - Math.cos(a) * 1.2, s.z + Math.sin(a) * 1.2],
      far = m.far(gx, gz)
    if (far > 0.45 && t < 5) {
      if (!m.doing) m.act('hop', i % 2 > 0)
      const v = Math.min(m.sprint, 1 + far * 2.4)
      m.wx = ((gx - m.x) / far) * v
      m.wz = ((gz - m.z) / far) * v
    } else if (!m.doing) m.act('hop', i % 2 > 0)
  }
  /** Hands on his head, down on his heels, or on his knees: everybody in his own way. */
  private sad(m: Man) {
    m.act('sad', false, ((this.men.indexOf(m) * 2 + this.score[0] + this.score[1]) % 3) / 2)
  }
  private walk(m: Man, secs: number) {
    const d = m.doing
    let look: number | null = null
    if (this.phase === 'set' && this.piece!.by === m) look = this.piece!.on > 0 ? this.points : null
    else if (d?.name === 'shoot' || d?.name === 'pass') {
      // he slows down over the ball
      m.wx *= 0.45
      m.wz *= 0.45
      look = Math.atan2(this.aimX - m.x, this.aimZ - m.z)
      if (this.striker !== m) look = m.face
    } else if (d?.name === 'overhead' || d?.name === 'nod') look = under(this, m)
    else if (d?.name === 'flip') look = m.face
    else if (d?.name === 'catch') look = this.points
    else if (d?.name === 'slide') {
      const v = d.t < 0.5 ? 5.4 * (1 - d.t * 1.5) : 0
      m.wx = Math.sin(m.face) * v
      m.wz = Math.cos(m.face) * v
      look = d.t < 0.2 ? m.aim : m.face
    } else if (d?.name === 'knees') {
      const v = 4.6 * Math.max(0, 1 - d.t / 0.75)
      m.wx = m.vx = Math.sin(m.aim) * v
      m.wz = m.vz = Math.cos(m.aim) * v
      look = m.aim
    } else if (d?.name === 'fall') {
      // on over the ground for a bit, and then he lies there
      const k = Math.exp(-(d.t < 0.4 ? 2.5 : 9) * secs)
      m.wx = m.vx *= k
      m.wz = m.vz *= k
      look = m.face
    } else if (d?.name === 'hop' && this.scorer && m.speed < 1.4) look = m.keeper ? Math.PI / 2 : Math.atan2(this.scorer.x + 1.3 - m.x, this.scorer.z - m.z)
    else if (d?.name === 'sad') look = m.face
    else if (d?.name === 'dive') look = m.face
    else if (d?.name === 'poke') {
      m.wx *= 0.9
      m.wz *= 0.9
      look = m.aim
    } else if (m.stun > 0) {
      m.wx *= 0.25
      m.wz *= 0.25
    } else if (m !== this.owner && (m.speed < 1.9 || m.keeper || (m === this.hero && this.owner && m.far(this.ball.x, this.ball.z) < 2.6 && this.chasing))) look = Math.atan2(this.ball.x - m.x, this.ball.z - m.z)
    if (this.held && this.owner === m && this.phase === 'play') look = this.points
    if (m.glad && m.doing?.name !== 'knees' && m.doing?.name !== 'flip') look = Math.PI / 2
    // a trick takes him to one side: he pushes himself off
    const lean = d && LEANS[d.name as Skill]
    if (lean && d.t > lean[0] && d.t < lean[1]) {
      const by = Math.sin(((d.t - lean[0]) / (lean[1] - lean[0])) * Math.PI) * lean[2] * (d.left ? -1 : 1) * secs
      m.vx += Math.cos(m.face) * by
      m.vz -= Math.sin(m.face) * by
    }
    if (this.ball.wet) this.wades(m, secs)
    m.move(secs, look)
    const inGoal = Math.abs(m.x) < PITCH.goal + 0.3
    m.x = clamp(m.x, -PITCH.wallX + 0.3, PITCH.wallX - 0.3)
    m.z = clamp(m.z, inGoal ? -PITCH.z + 0.15 : -PITCH.wallZ + 0.3, inGoal ? PITCH.z - 0.15 : PITCH.wallZ - 0.3)
  }
  /** Through water one runs slower, it splashes, and who turns or tackles in it may lose his feet. */
  private wades(m: Man, secs: number) {
    const k = deep(m.x, m.z)
    if (k <= 0) return
    m.wx *= 1 - 0.16 * k
    m.wz *= 1 - 0.16 * k
    if (this.phase !== 'play' || m.speed < 2.6 || m.doing || m.keeper || m.stun > 0) return
    const turn = Math.hypot(m.wx - m.vx, m.wz - m.vz)
    if (this.dice() > 0.5 * secs * Math.max(0, turn - 1.2)) return
    if (this.owner === m) {
      this.owner = null
      this.last = m
      Object.assign(this.ball, { vx: m.vx * 0.8, vz: m.vz * 0.8 })
    }
    this.falls(m)
    this.news.push({ what: 'slip', x: m.x, z: m.z })
  }
  /** Two never stand in the same place, and nobody pushes anybody along: whoever runs into the other one is stopped. */
  private apart() {
    const { men } = this
    for (let i = 0; i < men.length; i++)
      for (let j = i + 1; j < men.length; j++) {
        const [a, b] = [men[i], men[j]],
          [dx, dz] = [b.x - a.x, b.z - a.z],
          d = Math.hypot(dx, dz)
        if (d >= 0.6 || d < 1e-6) continue
        const [nx, nz] = [dx / d, dz / d],
          // how fast each of them comes at the other
          [va, vb] = [Math.max(0, a.vx * nx + a.vz * nz), Math.max(0, -b.vx * nx - b.vz * nz)],
          k = (va + 0.05) / (va + vb + 0.1),
          by = 0.6 - d
        a.x -= nx * by * k
        a.z -= nz * by * k
        b.x += nx * by * (1 - k)
        b.z += nz * by * (1 - k)
        // it goes out of him in a blink, and not at once: his legs have to come along
        a.vx -= nx * va * 0.14
        a.vz -= nz * va * 0.14
        b.vx += nx * vb * 0.14
        b.vz += nz * vb * 0.14
        if (this.phase !== 'play' || a.team === b.team) continue
        // only his own hurry costs him the ball: whoever runs at him has to use his feet
        if (this.owner === a && va > 1.6) this.bump(a, b, va)
        else if (this.owner === b && vb > 1.6) this.bump(b, a, vb)
      }
  }
  /** Whoever runs into somebody with the ball loses it easily, and maybe his balance as well. */
  private bump(o: Man, q: Man, v: number) {
    if (this.held || o.bumped > 0 || o.safe > 0 || this.kick) return
    const { ball } = this
    o.bumped = q.bumped = 0.55
    if (o.fury > 0) {
      // nobody holds him now
      if (!q.keeper) this.falls(q)
      return
    }
    const strong = q.skill('strength') - o.skill('strength'),
      // from behind or from the side he can keep it: then his body is in between
      front = Math.cos(turned(Math.atan2(q.x - o.x, q.z - o.z) - o.face))
    this.news.push({ what: 'bump', x: (o.x + q.x) / 2, z: (o.z + q.z) / 2, hard: clamp(v / 6, 0.2, 1) })
    if (front < 0.35 || q.stun > 0) return
    if (this.dice() > 0.4 + 0.07 * v + 0.5 * strong - 0.25 * (1 - this.nerve(q))) return
    this.owner = null
    this.last = o
    o.off = 0.7
    if (v > 4.2 && this.dice() < 0.6) this.falls(o)
    else {
      o.stun = 0.4
      o.act('trip')
    }
    // it jumps away from both of them, more to him who stood
    const a = Math.atan2(ball.x - q.x, ball.z - q.z) + this.stray() * 0.9
    Object.assign(ball, { vx: Math.sin(a) * 1.6 + q.vx * 0.5, vz: Math.cos(a) * 1.6 + q.vz * 0.5, vy: 0.9 })
    this.gain(q.team, 0.08)
    if (o === this.hero && !this.auto) this.change()
  }
  /** He goes down, and has to get up again. */
  private falls(m: Man) {
    m.act('fall', this.dice() < 0.5)
    m.stun = 1.25
    m.off = 1.3
  }

  // ---------- the ball
  /** The ball lies free before somebody else's feet: whoever comes now, gets it. */
  get open() {
    const o = this.owner
    return this.phase === 'play' && !!o && !this.held && o.loose && o.since > 0.08 && o.tap > 0.06 && o.safe <= 0
  }
  /** It stays at his feet, whichever way he turns: every second step nudges it a little ahead. Only who sprints lets it roll further, now and then. */
  private dribble(m: Man, secs: number) {
    const { ball } = this,
      fast = Math.hypot(m.wx, m.wz),
      way = m.face + clamp(turned((fast > 0.4 ? Math.atan2(m.wx, m.wz) : m.face) - m.face), -0.9, 0.9) * 0.6
    m.since += secs
    m.tap -= secs
    // standing, he has his sole on it and rolls it to and fro
    this.rest = m.speed < 0.35 ? this.rest + secs : 0
    if (m.tap <= 0) {
      const good = m.skill('dribbling') * 0.6 + this.touch(m) * 0.4,
        v = m.speed
      m.loose = !m.loose && v > m.run * 1.12 && m.safe <= 0 && m.fury <= 0 && this.dice() < 0.62 - 0.3 * good
      m.since = 0
      m.tap = this.beat = m.loose ? 0.62 : v < 0.5 ? 0.5 : 0.5 / beat({ v: v / 0.8, fast: v > m.run * 1.1 ? 1 : 0, ball: 1 })
      this.inner = -this.inner
    }
    const k = clamp(m.since / this.beat, 0, 1),
      ahead = 0.3 + 0.012 * m.speed + 0.05 * Math.sin(this.rest * 4.2) * clamp(this.rest * 2, 0, 1) + (m.loose ? 0.5 : 0.21 * clamp(m.speed / 3, 0, 1)) * 4 * k * (1 - k),
      side = 0.07 * this.inner * (1 - 2 * k) * clamp(m.speed / 1.5, 0, 1),
      [sin, cos] = [Math.sin(way), Math.cos(way)],
      [x, z] = [ball.x, ball.z],
      // he takes it along, and it goes to its place quickly but never at once
      near = 1 - Math.exp(-19 * secs)
    ball.x += m.vx * secs
    ball.z += m.vz * secs
    const d = m.doing,
      path = d && !this.air ? WITH_BALL[d.name as Skill]?.(d.t) : undefined
    if (path) {
      // a trick has its own way for the ball, and his feet know it
      const [s, up, a] = path,
        q = d!.left ? -s : s,
        [sn, cs] = [Math.sin(m.face), Math.cos(m.face)],
        k = 1 - Math.exp(-34 * secs)
      ball.x += (m.x + sn * a + cs * q - ball.x) * k
      ball.z += (m.z + cs * a - sn * q - ball.z) * k
      ball.y += (ROUND + up - ball.y) * k
      m.tap = 0.05
    } else {
      const k = this.air ? 1 - Math.exp(-7 * secs) : near
      ball.x += (m.x + sin * ahead + cos * side - ball.x) * k
      ball.z += (m.z + cos * ahead - sin * side - ball.z) * k
    }
    if (!path) this.sinks(secs)
    ball.vx = (ball.x - x) / secs
    ball.vz = (ball.z - z) / secs
    ball.curl = 0
  }
  /** He has it, but it is still on its way down to his feet. */
  air = false
  /** It falls as everything falls, jumps once, and lies still. */
  private sinks(secs: number) {
    const { ball } = this
    if (!this.air) {
      ball.y += (ROUND - ball.y) * (1 - Math.exp(-18 * secs))
      ball.vy = 0
      return
    }
    ball.vy -= 9.8 * secs
    ball.y += ball.vy * secs
    if (ball.y > ROUND) return
    ball.y = ROUND
    ball.vy = ball.vy < -1.6 ? -ball.vy * 0.24 : 0
    this.air = ball.vy > 0
  }
  /** How long he already stands with it. */
  rest = 0
  /** How long this touch lasts, and with which foot it was. */
  private beat = 0.4
  private inner = 1
  /** Somebody has it in his hands, also while he throws. */
  get inHands() {
    return this.held || this.arms > 0
  }
  /** Before his feet, or in the arms of a keeper. */
  private lead(m: Man, secs: number) {
    const { ball, inHands } = this,
      hits = m.doing?.name === 'flick' || m.doing?.name === 'shoot' || m.doing?.name === 'pass' || m.doing?.name === 'throw' || m.doing?.name === 'toss',
      far = inHands ? 0.24 : 0.4 + 0.035 * m.speed,
      k = 1 - Math.exp(-(inHands ? 30 : 16) * secs),
      y = inHands ? 0.78 : ROUND
    if (!inHands && !hits && this.phase === 'play') this.dribble(m, secs)
    else {
      m.tap = 0
      ball.x += (m.x + Math.sin(m.face) * far - ball.x) * k + m.vx * secs * (1 - k)
      ball.z += (m.z + Math.cos(m.face) * far - ball.z) * k + m.vz * secs * (1 - k)
      if (this.air && !inHands) this.sinks(secs)
      else ball.y += (y - ball.y) * k
      ball.vx = m.vx
      ball.vz = m.vz
      if (!this.air) ball.vy = 0
      ball.curl = 0
    }
    if (this.phase !== 'play' || inHands) return
    if (this.snatched(m, secs)) return
    // whoever runs into the goal with it has scored as well, and whoever runs over a line is out
    if (Math.abs(ball.x) < PITCH.goal - 0.1 && Math.abs(ball.z) > PITCH.z + 0.08) {
      this.owner = null
      ball.inside = true
      this.goal()
    } else if (this.over()) this.out()
  }
  /** Whoever gets a foot to it before he does has it: nobody has to press anything for that. */
  private snatched(o: Man, secs: number) {
    if (o.safe > 0 || o.fury > 0 || this.air) return false
    const { ball } = this,
      mine = o.far(ball.x, ball.z)
    for (const q of this.others(o)) {
      if (q.off > 0 || q.stun > 0 || q.keeper !== (q.keeper && Math.abs(q.z) > PITCH.z - 2.6)) continue
      const d = q.far(ball.x, ball.z)
      if (d > 0.4 || d > mine - 0.04) continue
      if (this.dice() > 1 - Math.exp(-secs * (this.open ? 4 : this.meets(o, q) ? 2.6 : 0.25) * (q === this.hero ? 1.4 : 0.4 + 0.6 * this.nerve(q)) * (1.5 - o.skill('dribbling') * 0.7))) continue
      this.win(q, o)
      return true
    }
    return false
  }
  /** `o` runs with the ball straight to where `q` stands and waits for it. */
  private meets = (o: Man, q: Man) => o.speed > 1.5 && Math.cos(turned(Math.atan2(q.x - o.x, q.z - o.z) - Math.atan2(o.vx, o.vz))) > 0.7 && Math.cos(turned(Math.atan2(o.x - q.x, o.z - q.z) - q.face)) > 0.3
  /** `m` takes it away from `o`, and it is his at once. */
  win(m: Man, o: Man, hard = false) {
    this.kick = this.striker === o ? null : this.kick
    o.off = 1.1
    o.stun = 0.4
    if (hard) this.falls(o)
    else o.act('trip')
    if (m.doing?.name === 'poke') m.stun = 0
    this.give(m, m.keeper)
    m.safe = 1.3
    m.tap = 0
    this.gain(m.team, 0.16)
    this.news.push({ what: 'won', who: m, from: o })
  }
  private roll(secs: number) {
    const { ball } = this
    if (this.owner) return this.lead(this.owner, secs)
    const hit = ball.step(secs)
    if (hit === 'goal' && this.phase === 'play') return this.goal()
    if (hit === 'out' && this.phase !== 'play') return void Object.assign(ball, { vx: 0, vz: 0 })
    if (hit === 'tyre' || hit === 'post' || hit === 'ground') this.news.push({ what: hit === 'ground' ? 'bounce' : hit, x: ball.x, z: ball.z, hard: clamp(ball.speed / 12, 0, 1) })
    if (this.phase !== 'play') return
    if (this.over()) return this.out()
    if (ball.y > 0.5 && this.last) for (const m of this.men) if (m !== this.hero || this.auto) up(this, m, false, secs * (m === this.to ? 60 : 16) * (ball.kind === 'plastic' ? 2 : 1) * this.nerve(m))
    const h = this.hero
    if (h && !this.auto && this.chasing) up(this, h, true, 1)
    this.taken()
  }
  /** All of it is over a line, and it is no goal. */
  private over() {
    const { ball } = this
    return !ball.inside && (Math.abs(ball.x) > PITCH.x + ROUND || Math.abs(ball.z) > PITCH.z + ROUND)
  }
  private goal() {
    const team = (this.ball.z * this.dir(0) > 0 ? 0 : 1) as 0 | 1,
      by = this.last?.team === team ? this.last : null
    this.score[team]++
    this.phase = 'goal'
    this.t = 0
    this.scorer = by ?? this.nearest(team, this.ball.x, this.ball.z)
    this.to = null
    this.news.push({ what: 'goal', who: by, team })
  }
  private out() {
    const { ball } = this,
      from = this.last?.team ?? 0,
      team = (1 - from) as 0 | 1,
      [sx, sz] = [Math.sign(ball.x) || 1, Math.sign(ball.z) || 1]
    if (Math.abs(ball.x) > PITCH.x + ROUND && Math.abs(ball.z) <= PITCH.z + ROUND) return this.stop('throwin', team, sx * (PITCH.x + 0.12), clamp(ball.z, -PITCH.z + 0.6, PITCH.z - 0.6))
    // behind the goal of whoever touched it last: a corner for the others
    if (sz === -this.dir(from)) return this.stop('corner', team, sx * (PITCH.x - 0.12), sz * (PITCH.z - 0.12))
    if (this.shot && this.shot.team === from && !this.shot.busy) this.shot.act('ouch')
    this.shot = null
    this.stop('goalkick', team, sx * 1.3, sz * (PITCH.z - 1.7))
  }
  private stop(what: Kick, team: 0 | 1, x: number, z: number) {
    const { ball } = this,
      by = what === 'goalkick' ? this.men.find((m) => m.team === team && m.keeper)! : this.nearest(team, x, z)
    this.phase = 'set'
    this.t = 0
    this.piece = { what, team, x, z, by, t: 0, on: 0, from: [ball.x, ball.y, ball.z], fly: 0, long: 0 }
    this.owner = this.to = this.striker = this.kick = null
    this.held = this.hot = false
    this.arms = this.charge = 0
    this.last = by
    this.offs.clear()
    this.points = what === 'throwin' ? (x > 0 ? -Math.PI / 2 : Math.PI / 2) : Math.atan2(-x * 0.6, this.dir(team) * PITCH.z - z || -z)
    if (what === 'corner') this.points = Math.atan2(-x, Math.sign(z) * (PITCH.z - 2.4) - z)
    for (const m of this.men) {
      m.think = 0
      m.loose = false
      m.leap = m.fury > 0 ? m.leap : 0
    }
    if (team === this.you) this.hero = by
    else if (this.you !== null && this.hero?.keeper) this.hero = this.nearest(this.you, x, z)
    if (what !== 'freekick') this.news.push({ what: 'out', piece: what, team })
  }
  /** Where whoever has a dead ball, or holds one in his arms, looks and aims at. */
  points = 0
  /** Whom you play is steered while the ball is dead. */
  private steers = false
  /** Everybody goes to where he belongs, and one of them to the ball. */
  private goes(m: Man, secs: number) {
    const p = this.piece!
    if (m !== p.by) {
      if (this.t < 0.4) m.wx = m.wz = 0
      else if (m !== this.hero || !this.steers || this.auto) place(this, m, p, secs)
      return
    }
    if (m.busy && !m.doing) return
    const [sin, cos] = [Math.sin(this.points), Math.cos(this.points)],
      back = p.what === 'throwin' ? 0 : 0.36,
      [x, z] = [p.x - sin * back, p.z - cos * back],
      far = m.far(x, z)
    if (p.on > 0) {
      // he goes around it while he aims
      const k = 1 - Math.exp(-12 * secs)
      m.vx = m.vz = m.wx = m.wz = 0
      m.x += (x - m.x) * k
      m.z += (z - m.z) * k
      return
    }
    const v = far < 0.12 ? 0 : Math.min(m.sprint, 1.2 + far * 3.2)
    m.wx = far ? ((x - m.x) / far) * v : 0
    m.wz = far ? ((z - m.z) / far) * v : 0
    if (p.fly && p.t > p.fly + p.long + 0.12 && (far < 0.25 || p.t > 5.5)) {
      p.on = 1e-3
      this.owner = m
      this.held = p.what === 'throwin'
      if (this.held) m.act('aloft')
      else m.doing = null
    }
  }
  /** It rolls out and lies there. Somebody beside the field throws it back so that it comes down just when he is there, and then it waits. */
  private bring(secs: number) {
    const { ball } = this,
      p = this.piece!,
      m = p.by,
      side = p.what === 'throwin'
    p.t += secs
    if (p.on > 0) p.on += secs
    if (!p.fly) {
      ball.step(secs)
      ball.inside = false
      if (p.t < 0.5 || (m.far(p.x, p.z) > 1.5 && p.t < 3.4)) return
      p.fly = p.t
      p.from = [ball.x, ball.y, ball.z]
      p.long = clamp(0.42 + 0.07 * Math.hypot(p.x - ball.x, p.z - ball.z), 0.5, 0.85)
      this.news.push({ what: 'back', x: ball.x, z: ball.z })
      if (side) m.act('catch')
    }
    const k = clamp((p.t - p.fly) / p.long, 0, 1),
      // into his hands, or onto the ground, where it still rolls a little
      [x, y, z] = side ? [m.x + Math.sin(m.face) * 0.24, 0.98, m.z + Math.cos(m.face) * 0.24] : [p.x, ROUND, p.z],
      far = side ? k : 1 - (1 - k) ** 1.7
    if (k < 1) {
      const up = side ? 4 * 0.42 * k * (1 - k) : 0.55 * Math.abs(Math.sin(Math.min(1, k * 1.5) * Math.PI)) + (k > 0.67 ? 0.1 * Math.sin((k - 0.67) * 3 * Math.PI) : 0)
      ball.put(p.from[0] + (x - p.from[0]) * far, p.from[2] + (z - p.from[2]) * far, Math.max(ROUND, p.from[1] + (y - p.from[1]) * k + up))
    } else if (side) {
      const q = 1 - Math.exp(-12 * secs)
      ball.put(x, z, ball.y + ((p.on > 0 ? 1.42 : y) - ball.y) * q)
    } else ball.put(x, z)
    // whoever thinks for himself looks around first
    const mine = m === this.hero && !this.auto
    if (p.on > (mine ? 8 : p.what === 'corner' ? 1.5 : 0.75) && !this.kick) this.begin(m)
  }
  /** Somebody who thinks for himself brings it back. */
  private begin(m: Man) {
    const p = this.piece!,
      d = this.dir(m.team),
      far = m.far(0, d * PITCH.z)
    if (p.what === 'corner') return this.launch(m, Math.sin(this.points), Math.cos(this.points), 0.55)
    if (p.what === 'freekick' && far < 8.5) return this.shoot(m, this.corner(m, { x: 0 }), clamp(0.35 + far * 0.055, 0.4, 0.9))
    const to = this.mate(m, 0, d * 0.6)
    if (to) {
      this.points = Math.atan2(to.to.x - m.x, to.to.z - m.z)
      this.pass(m, to.to, p.what === 'throwin' || to.high || (p.what === 'goalkick' && to.good < 2.6))
    } else this.launch(m, 0, d, 0.6)
  }
  /** A long high ball to whoever is found that way, or simply that way. */
  launch(m: Man, x: number, z: number, hard: number) {
    const { ball } = this,
      l = Math.hypot(x, z) || 1,
      [ux, uz] = [x / l, z / l],
      far = this.held && this.phase === 'set' ? 3 + 5 * hard : 5 + 11 * hard,
      [px, pz] = [clamp(ball.x + ux * far, -8.2, 8.2), clamp(ball.z + uz * far, -10.4, 10.4)]
    let to: Man | null = null,
      near = 4.2
    for (const q of this.mates(m)) {
      if (q.keeper || q.stun > 0) continue
      const f = q.far(px, pz)
      if (f < near) [to, near] = [q, f]
    }
    if (to) return this.pass(m, to, true)
    this.pass(m, { x: px, z: pz, vx: 0, vz: 0 }, true)
  }
  // ---------- offside
  /** Who stood too far ahead when the ball was played. */
  private offs = new Map<Man, number>()
  /** How far ahead somebody of a team may be: the ball, the last but one of the others, or the middle. Seen the way he plays. */
  line(team: 0 | 1) {
    const d = this.dir(team),
      l = this.men.filter((q) => q.team !== team).map((q) => q.z * d).sort((a, b) => b - a)
    return Math.max(0, l[1], this.ball.z * d)
  }
  isOff = (m: Man) => m.z * this.dir(m.team) > this.line(m.team) + 0.22
  private flag(m: Man) {
    this.news.push({ what: 'offside', who: m, line: this.offs.get(m)! })
    this.stop('freekick', (1 - m.team) as 0 | 1, clamp(m.x, -8.4, 8.4), clamp(m.z, -10.2, 10.2))
  }
  /** With nobody at the buttons you still see somebody: whoever has the ball, or is near it. */
  private watch() {
    if (this.phase !== 'play') return
    const { hero, owner, you } = this
    if (owner?.team === you) this.hero = owner
    else {
      const n = this.nearest(you!, this.ball.x, this.ball.z)
      if (!hero || hero.keeper || n.far(this.ball.x, this.ball.z) < hero.far(this.ball.x, this.ball.z) - 1) this.hero = n
    }
  }
  private taken() {
    const { ball } = this
    let best: Man | null = null,
      near = 1e9
    for (const m of this.men) {
      if (m.off > 0 || m.stun > 0) continue
      if (m.keeper && this.saves(m)) return
      const d = m.far(ball.x - Math.sin(m.face) * 0.18, ball.z - Math.cos(m.face) * 0.18),
        // whom it is meant for, stretches for it
        // and nobody gets a foot to a hard one that only passes him
        reach = m.doing?.name === 'slide' ? 0.8 : this.to === m ? 0.6 + 0.14 * this.touch(m) : ball.speed > 6.5 ? 0.24 : 0.42 + 0.14 * this.touch(m)
      if (d < reach && d < near && ball.y < 1.12 && m.doing?.name !== 'overhead' && m.doing?.name !== 'nod') [best, near] = [m, d]
    }
    if (!best) return
    const fast = Math.hypot(ball.vx - best.vx, ball.vz - best.vz, ball.vy)
    // too hard for anybody: it jumps off him
    if (fast > (this.to === best ? 12 : 9.5) + 3 * this.touch(best) - (ball.y > 0.65 ? 2.5 : 0)) {
      const a = Math.atan2(ball.vx, ball.vz) + Math.PI + this.stray() * 0.9
      Object.assign(ball, { vx: Math.sin(a) * fast * 0.32, vz: Math.cos(a) * fast * 0.32, vy: 1.4 + this.dice() })
      best.off = 0.25
      this.last = best
      this.news.push({ what: 'bounce', x: ball.x, z: ball.z, hard: 0.7 })
      return
    }
    this.give(best, best.keeper && this.box(best))
  }
  /** In front of his own goal, where a keeper may use his hands. */
  private box = (m: Man) => Math.abs(m.x) < 3.6 && Math.abs(-this.dir(m.team) * PITCH.z - m.z) < 3.4
  give(m: Man, held = false) {
    if (this.offs.has(m)) return this.flag(m)
    this.offs.clear()
    const was = this.owner ?? this.last
    this.owner = this.last = m
    this.hot = m.loose = false
    m.since = m.tap = 0
    this.to = null
    this.held = held
    this.arms = 0
    // out of the air with his chest or a thigh, and from there it falls
    const soft = held ? null : takes(m, this.ball.y)
    this.air = !!soft
    if (soft) {
      this.ball.vy = soft.vy
      if (!m.busy) m.act(soft.name, m.foot === 'left')
      m.safe = Math.max(m.safe, 0.4)
      this.news.push({ what: 'tamed', x: this.ball.x, z: this.ball.z })
    }
    m.had = 0
    m.think = 0
    if (held) {
      m.act('hold')
      this.points = this.dir(m.team) < 0 ? Math.PI : 0
    }
    if (this.you === null) return
    if (m.team !== this.you && this.hero && this.hero.stun > 0.6) this.hero = this.nearest(this.you, m.x, m.z)
    if (m.team === this.you) {
      if ((!m.keeper || held) && this.hero !== m) {
        this.hero = m
        this.charge = 0
      }
    } else if (this.hero?.keeper || (was?.team !== m.team && this.hero && this.hero.far(m.x, m.z) > 3.5)) this.hero = this.nearest(this.you, m.x, m.z)
  }
  /** What a keeper has in the way of it. */
  private saves(m: Man): boolean {
    const { ball } = this,
      goal = -this.dir(m.team) * PITCH.z
    if (!this.box(m)) return false
    // a slow one from his own people is no save
    if (ball.speed < 3 && ball.y < 0.8 && m.far(ball.x, ball.z) < 0.6) {
      this.give(m, true)
      return true
    }
    const d = m.doing,
      fast = ball.speed
    if (d?.name === 'dive') {
      if (d.t < 0.12 || d.t > 0.75) return false
      // from his feet to his hands, flat over the ground
      const side = Math.cos(m.face) * (d.left ? 1 : -1),
        k = clamp((d.t - 0.1) / 0.18, 0, 1),
        long = 0.35 + 0.72 * k,
        u = clamp((ball.x - m.x) * side, -0.2, long),
        low = 0.18 + 0.75 * d.hard * clamp((0.62 - d.t) / 0.3, 0, 1)
      if (Math.abs(ball.z - m.z) > 0.24 || Math.hypot(ball.x - m.x - u * side, (ball.y - low) * 0.8) > 0.25) return false
    } else if (Math.hypot(ball.x - m.x, ball.z - m.z) > 0.44 || ball.y > 1.5) return false
    m.off = 0.1
    if (this.last && this.last.team !== m.team) {
      this.gain(m.team, 0.12)
      this.gain(this.last.team, 0.12)
    }
    this.offs.clear()
    this.last = m
    this.news.push({ what: 'save', x: ball.x, z: ball.z, hard: clamp(fast / 13, 0.2, 1) })
    if (this.shot && !this.shot.busy && this.shot !== this.hero) this.shot.act('ouch')
    this.shot = null
    if (this.dice() < 1.3 * m.skill('defending') - fast * 0.04 + (d?.name === 'dive' ? -0.08 : 0.3) - (this.hot ? 0.5 : 0)) {
      this.give(m, true)
      if (d) m.doing = d
      return true
    }
    // only with his fingertips
    const out = Math.sign(ball.x - m.x || this.stray())
    Object.assign(ball, { vx: out * (2.5 + 2.5 * this.dice()), vz: (this.dice() < 0.65 ? 1 : -0.6) * Math.sign(goal) * (0.8 + 2 * this.dice()), vy: 1.5 + 2 * this.dice() })
    m.off = 0.7
    return true
  }

  /** A keeper throws himself on the ball before somebody's feet. */
  smother(m: Man) {
    const o = this.owner
    if (!o || o.team === m.team) return
    m.act('scoop')
    m.wait = 1.2
    m.aim = Math.atan2(this.ball.x - m.x, this.ball.z - m.z)
    if (this.dice() < 0.25 + 0.6 * m.skill('defending') - 0.35 * o.skill('dribbling') + (this.open ? 0.4 : 0)) {
      this.news.push({ what: 'save', x: this.ball.x, z: this.ball.z, hard: 0.3 })
      this.win(m, o)
    } else m.stun = 0.35
  }

  // ---------- what they do
  private aimX = 0
  private aimZ = 0
  private striker: Man | null = null
  /** Whose shot is on its way. */
  private shot: Man | null = null
  private kick: { vx: number; vy: number; vz: number; curl: number; to: Man | null } | null = null
  /** The foot that is nearer to the ball, unless he only trusts the other one. */
  private side(m: Man, a: number) {
    if (m.foot === 'both') return turned(a - m.face) > 0
    return m.foot === 'left'
  }
  /** `x` = where between the posts, -1 to 1. `hard` = 0 to 1. */
  shoot(m: Man, x: number, hard: number) {
    const { ball } = this,
      gz = this.dir(m.team) * PITCH.z,
      gx = clamp(x, -1, 1) * (PITCH.goal - 0.3),
      a = Math.atan2(gx - m.x, gz - m.z),
      far = Math.hypot(gx - ball.x, gz - ball.z),
      // the other foot, somebody in the way, a crooked ball: all of it costs
      body = Math.abs(turned(a - m.face)) / Math.PI,
      // on the wrong side, and he has only one good foot
      wrong = m.foot !== 'both' && Math.abs(turned(a - m.face)) > 0.25 && turned(a - m.face) > 0 !== (m.foot === 'left'),
      near = Math.min(...this.others(m).map((q) => q.far(m.x, m.z))),
      good = m.skill('shooting') * 0.65 + this.touch(m) * 0.35,
      loose = (1.9 - 0.9 * this.nerve(m)) * (0.03 + 0.1 * (1 - good)) * (1 + 1.1 * body + (near < 1 ? 0.6 : 0) + 0.6 * Math.max(0, hard - 0.75)) * (wrong ? 1.4 : 1) * (m.fury > 0 ? 0.35 : 1),
      v = (values.play.shot + values.play.power * hard) * (0.86 + 0.2 * m.skill('shooting')) * values.ball[ball.kind].hard * (wrong ? 0.92 : 1) * (m.fury > 0 ? 1.35 : 1),
      t = far / (v * 0.86),
      // to the height it should have at the goal, and a little of it is luck
      high = 0.25 + 1.35 * hard ** 1.6 + this.stray() * (0.25 + 0.5 * hard) * (1.35 - good),
      b = a + this.stray() * loose
    this.aimX = gx
    this.aimZ = gz
    this.striker = m
    this.kick = { vx: Math.sin(b) * v, vz: Math.cos(b) * v, vy: clamp((Math.max(ROUND, high) - ball.y) / t + 4.9 * t, -3, 6.2), curl: this.stray() * 0.9, to: null }
    m.act('shoot', this.side(m, a), hard)
  }
  /** To somebody of his own, a little ahead of where he runs. */
  pass(m: Man, to: Man | { x: number; z: number; vx: number; vz: number }, high = false) {
    const { ball } = this,
      far0 = Math.hypot(to.x - ball.x, to.z - ball.z),
      t0 = far0 / 7.5,
      [x, z] = [clamp(to.x + to.vx * t0 * 0.85, -8.6, 8.6), clamp(to.z + to.vz * t0 * 0.85, -10.9, 10.9)],
      a = Math.atan2(x - ball.x, z - ball.z),
      far = Math.hypot(x - ball.x, z - ball.z),
      good = m.skill('passing') * 0.7 + this.touch(m) * 0.3,
      b = a + this.stray() * 0.1 * (1.15 - good),
      // before the goal it should come to somebody's head, and not to his feet
      cross = this.crosses(m, x, z),
      T = 0.55 + far * (cross ? 0.042 : 0.055),
      flies = cross ? sends(ball, [x, 1.25, z], T) : null,
      v = flies ? Math.hypot(flies.vx, flies.vz) : high ? (far / T) * (1 + values.ball[ball.kind].drag * far * 0.55) : speedFor(far, 3.2, ball.kind)
    this.aimX = x
    this.aimZ = z
    this.striker = m
    this.kick = { vx: Math.sin(b) * v, vz: Math.cos(b) * v, vy: flies ? flies.vy : high ? 4.9 * T : 0, curl: 0, to: 'who' in to ? to : null }
    if (this.held) {
      this.points = a
      // over his head with both hands from the side, out of one hand from the goal
      const side = this.phase === 'set'
      if (side) {
        const T = 0.45 + far * 0.05
        Object.assign(this.kick, { vx: Math.sin(b) * (far / T), vz: Math.cos(b) * (far / T), vy: 4.9 * T - 1.1 / T })
      }
      m.act(side ? 'toss' : 'throw')
      m.doing!.hard = 0
      if (!side) this.kick.vy = Math.max(this.kick.vy, 1.2)
      this.arms = side ? 1.42 : 1.1
    } else m.act('pass', this.side(m, a), clamp(far / 12, 0, 1))
  }
  /** From the side to somebody close before the goal. */
  crosses(m: Man, x: number, z: number) {
    const d = this.dir(m.team),
      { ball } = this
    return !this.held && z * d > 6.2 && Math.abs(x) < 3.8 && ball.z * d > 5 && Math.hypot(ball.x - x, ball.z - z) > 3 && (Math.abs(ball.x) > 3.4 || this.piece?.what === 'corner')
  }
  /** How close somebody of the others stands to the way of the ball there. */
  lane(m: Man, x: number, z: number, keeper = false) {
    const { ball } = this,
      [dx, dz] = [x - ball.x, z - ball.z],
      d2 = dx * dx + dz * dz || 1
    let near = 9
    for (const o of this.men) {
      if (o.team === m.team || (o.keeper && !keeper)) continue
      const k = clamp(((o.x - ball.x) * dx + (o.z - ball.z) * dz) / d2, 0.05, 0.96)
      near = Math.min(near, Math.hypot(o.x - ball.x - dx * k, o.z - ball.z - dz * k))
    }
    return near
  }
  /** It leaves his hand, and not his foot. */
  private arms = 0
  /** Whom he would find: in the direction he points at, open, and better further ahead. */
  mate(m: Man, x: number, z: number): { to: Man; high: boolean; good: number } | null {
    const { ball } = this,
      l = Math.hypot(x, z)
    let best: { to: Man; high: boolean; good: number } | null = null
    for (const q of this.mates(m)) {
      if (q.stun > 0 || q.keeper) continue
      const [dx, dz] = [q.x - ball.x, q.z - ball.z],
        d = Math.hypot(dx, dz)
      if (d < 1.4 || d > 17) continue
      // whoever thinks sees that he would be offside, and you hardly ever get him
      const off = this.isOff(q) && (this.phase === 'play' || this.piece?.what === 'freekick')
      if (off && (m !== this.hero || this.auto)) continue
      const way = l > 0.2 ? (dx * x + dz * z) / (d * l) : 0.4,
        free = Math.min(3, ...this.others(m).map((o) => o.far(q.x, q.z))),
        // how close somebody stands to the line
        line = this.lane(m, q.x, q.z, true),
        // somebody in the way: over him, if it is far enough for that
        high = (line < 0.85 && d > 4.5) || this.crosses(m, q.x, q.z),
        good = 2.4 * way + 0.35 * free + 0.3 * Math.min(1.5, line) + (dz * this.dir(m.team)) * 0.07 - 0.05 * Math.abs(d - 6) - (off ? 1.4 : 0) - (line < 0.75 && !high ? 1.3 : 0) - (free < 0.9 ? 0.6 : 0) - (high ? 0.35 : 0)
      if (!best || good > best.good) best = { to: q, good, high }
    }
    return best
  }
  /** Past somebody. `way` = where he is steered to. */
  trick(m: Man, way: number | null = null, only?: Trick) {
    if (m.wait > 0 || this.held || this.air) return
    const own = choose(this, m, way),
      { name, left } = only ? { ...own, name: only } : own
    m.act(name, left)
    m.wait = 1.25
    m.safe = 0.6
    this.news.push({ what: 'skill', who: m, how: name })
    if (name === 'flick') {
      // over his head, and he runs around him
      const v = 2.7 + 0.35 * m.speed
      this.striker = m
      this.kick = { vx: Math.sin(m.face) * v, vz: Math.cos(m.face) * v, vy: 5.1, curl: 0, to: m }
    }
    // whoever is close falls for it, or not
    for (const q of this.others(m)) {
      const d = q.far(m.x, m.z)
      if (d > 1.7 || q.stun > 0) continue
      if (this.dice() < 0.35 + 0.6 * (m.skill('dribbling') * 0.7 + this.touch(m) * 0.3) - 0.35 * q.skill('defending')) {
        q.stun = 0.6
        q.act('trip')
        q.off = 0.8
        this.news.push({ what: 'trick', who: m, how: name })
        this.gain(m.team, 0.16)
      }
    }
  }
  /** It leaves somebody who hit it in the air. */
  sent(m: Man, v: { vx: number; vy: number; vz: number }, how: 'overhead' | 'nod') {
    const { ball } = this
    Object.assign(ball, v, { curl: 0 })
    this.last = this.shot = m
    this.to = null
    this.hot = false
    this.offs.clear()
    this.news.push({ what: 'kick', x: ball.x, z: ball.z, hard: how === 'overhead' ? 1 : 0.6 }, { what: how, who: m })
    this.gain(m.team, how === 'overhead' ? 0.3 : 0.1)
  }
  /** He throws himself at the ball. From near with a foot, from further away on his side through the dust. */
  tackle(m: Man, low = false) {
    if (m.busy || m.wait > 0 || this.phase !== 'play') return
    const { ball } = this,
      o = this.owner,
      // to where it will be
      [x, z] = [ball.x + (o ? o.vx : ball.vx) * 0.16, ball.z + (o ? o.vz : ball.vz) * 0.16],
      far = m.far(x, z),
      slides = low || (far > 1.75 && far < 3.2 && m.speed > 2.2)
    m.aim = far > 3.4 ? m.face : Math.atan2(x - m.x, z - m.z)
    m.act(slides ? 'slide' : 'poke', this.side(m, m.aim))
    m.wait = slides ? 1.6 : m === this.hero && !this.auto ? 0.6 : 1.3
    if (slides || far > 2.2) return
    // a quick long step
    const v = Math.min(7.5, Math.max(1.5, (far - 0.4) / 0.15))
    m.leap = 0.16
    m.leapX = Math.sin(m.aim) * v
    m.leapZ = Math.cos(m.aim) * v
  }
  /** The moment an act is about. */
  private hits(m: Man) {
    const { ball } = this,
      n = m.doing?.name ?? '',
      k = this.kick
    if (n === 'overhead' || n === 'nod') return strike(this, m)
    if ((n === 'flick' || n === 'shoot' || n === 'pass' || n === 'throw' || n === 'toss') && this.striker === m && k) {
      this.kick = this.striker = null
      if (this.owner !== m) return
      if (this.arms) ball.y = this.arms
      this.arms = 0
      this.owner = null
      this.last = m
      this.held = this.air = false
      this.to = k.to
      m.off = this.phase === 'set' ? 1 : n === 'flick' ? 0.55 : 0.4
      // from the side, a corner or the goal nobody is offside
      this.offs.clear()
      if (this.phase === 'play' || this.piece?.what === 'freekick') for (const q of this.mates(m)) if (!q.keeper && this.isOff(q)) this.offs.set(q, this.line(m.team) * this.dir(m.team))
      if (this.phase === 'set') {
        this.phase = 'play'
        this.t = 0
        this.piece = null
      }
      this.shot = n === 'shoot' ? m : null
      this.hot = n === 'shoot' && m.fury > 0
      if (this.hot) m.fury = 0
      if (n === 'flick') m.safe = 0
      if (n === 'pass') this.gain(m.team, 0.04)
      Object.assign(ball, { vx: k.vx, vy: k.vy, vz: k.vz, curl: k.curl })
      if (k.vy > 0.5) ball.y += 0.02
      this.news.push({ what: n === 'shoot' ? 'kick' : 'pass', x: ball.x, z: ball.z, hard: clamp(Math.hypot(k.vx, k.vz) / 14, 0, 1) })
      for (const q of this.men) q.think = Math.min(q.think, 0.12)
      if (m.team === this.you && (k.to || m.keeper)) this.hero = k.to ?? this.nearest(m.team, ball.x + k.vx, ball.z + k.vz)
      return
    }
    if (n !== 'poke' && n !== 'slide') return
    const o = this.owner,
      far = m.far(ball.x, ball.z)
    if (this.held || this.phase !== 'play' || (o && o.team === m.team)) return
    if (!o) {
      // nobody has it: then it is his
      if (far < (n === 'slide' ? 1.2 : 0.9) && ball.y < 0.6 && this.phase === 'play') this.give(m)
      return
    }
    if (far > (n === 'slide' ? 1.25 : 1)) return
    const p = this.open ? 1 : (m === this.hero && !this.auto ? 0.72 : 0.6) - 0.4 * (1 - this.nerve(m)) + 0.25 * (1 - this.nerve(o)) + 0.5 * (m.skill('defending') - 0.8 * (o.skill('dribbling') * 0.7 + this.touch(o) * 0.3)) + (n === 'slide' ? 0.15 : 0) + 0.15 * (m.skill('strength') - o.skill('strength'))
    this.news.push({ what: 'tackle', x: ball.x, z: ball.z, hard: n === 'slide' ? 1 : 0.6 })
    if (o.safe > 0 || o.fury > 0 || this.dice() > p) {
      m.stun = o.safe > 0 || o.fury > 0 ? 0.6 : 0.25
      this.news.push({ what: 'missed', who: m, from: o })
      return
    }
    this.win(m, o, n === 'slide' || (o.speed > 3.4 && this.dice() < 0.4))
  }

  // ---------- whoever plays himself
  private listen(w: Wish) {
    const m = this.hero,
      was = this.wish,
      pressed = (n: 'pass' | 'trick' | 'shoot' | 'special') => w[n] && !was[n]
    if (this.auto) {
      this.wish = { ...w }
      this.chasing = false
      this.charge = 0
      return
    }
    // a dead ball, or one in the arms of his keeper: he only aims, and then it goes
    const dead = this.phase === 'set',
      p = this.piece
    if (m && this.owner === m && this.held && !dead && !this.aims && !this.kick) {
      m.wx = m.wz = 0
      this.wish = { ...w }
      return
    }
    if (m && this.owner === m && (dead ? p!.on > 0 : this.held)) {
      const l = Math.hypot(w.x, w.z)
      if (l > 0.3) {
        const by = turned(Math.atan2(w.x, w.z) - this.points)
        this.points = turned(this.points + Math.sign(by) * Math.min(Math.abs(by), 0.11))
      }
      const [x, z] = [Math.sin(this.points), Math.cos(this.points)]
      m.wx = m.wz = 0
      if (!this.kick) {
        if (w.shoot) this.charge = Math.min(1, this.charge + 1 / 45)
        else if (was.shoot && this.charge > 0) {
          const gz = this.dir(m.team) * PITCH.z
          // a free kick that points at the goal is a shot
          if (p?.what === 'freekick' && Math.abs(turned(Math.atan2(-m.x, gz - m.z) - this.points)) < 0.5) this.shoot(m, this.corner(m, w), clamp(this.charge, 0.25, 1))
          else this.launch(m, x, z, this.charge)
          this.charge = 0
        } else if (pressed('pass')) {
          const to = this.mate(m, x, z)
          if (to) this.pass(m, to.to, to.high || p?.what === 'throwin')
          else this.launch(m, x, z, 0.3)
        }
      }
      this.wish = { ...w }
      return
    }
    if (dead) {
      // he goes where he belongs by himself, unless somebody steers him
      this.charge = 0
      this.steers = false
      if (m && m !== p!.by && Math.hypot(w.x, w.z) > 0.2 && this.t > 0.4) {
        ;[m.wx, m.wz] = [w.x * m.run, w.z * m.run]
        away(this, m, p!)
        this.steers = true
      }
      if (m && m !== p!.by && pressed('pass')) this.change()
      this.wish = { ...w }
      return
    }
    if (m) {
      const has = this.owner === m
      // held down without the ball: he goes after it by himself
      this.chasing = !has && w.shoot && !this.held
      const { ball } = this,
        quick = (w.sprint || (this.chasing && m.far(ball.x, ball.z) > 1.6)) && m.wind > 0.04
      let v = quick ? m.sprint * (has ? 0.9 : 1) : m.run,
        [x, z] = [w.x, w.z]
      if (this.chasing) {
        const o = this.owner,
          [dx, dz] = [ball.x + (o?.vx ?? ball.vx) * 0.25 - m.x, ball.z + (o?.vz ?? ball.vz) * 0.25 - m.z],
          l = Math.hypot(dx, dz) || 1
        x = x * 0.35 + (dx / l) * 0.9
        z = z * 0.35 + (dz / l) * 0.9
        const n = Math.max(1, Math.hypot(x, z))
        x /= n
        z /= n
        if (o && o.team !== m.team && l < 1.15) this.tackle(m)
      }
      m.wind = clamp(m.wind + (quick && Math.hypot(x, z) > 0.3 ? -0.2 : 0.13) / 60, 0, 1)
      if (m.fury > 0) v *= 1.2
      if (m.safe > 0) v *= 1.15
      if (this.charge > 0) v *= 0.75
      if (!m.busy) {
        m.wx = x * v
        m.wz = z * v
      }
      // it comes to him: he helps a little, wherever he is steered to
      if (!has && !this.chasing && this.to === m && (w.x || w.z) && !m.busy && ball.speed > 1.5 && m.far(ball.x, ball.z) < 5) {
        const [a, b] = [m.wx, m.wz]
        mind(this, m, 0, true)
        m.wx = a * 0.45 + m.wx * 0.65
        m.wz = b * 0.45 + m.wz * 0.65
      }
      // a ball that is meant for him, and nobody steers: he goes to it by himself
      if (!has && !this.chasing && !w.x && !w.z && this.to === m) mind(this, m, 0, true)
      if (has && !m.busy) {
        if (w.shoot) this.charge = Math.min(1, this.charge + 1 / 45)
        else if (was.shoot && this.charge > 0) {
          this.shoot(m, this.corner(m, w), clamp(this.charge, 0.18, 1))
          this.charge = 0
        }
        if (pressed('pass')) {
          const l = Math.hypot(w.x, w.z),
            to = l > 0.2 ? this.mate(m, w.x, w.z) : this.mate(m, Math.sin(m.face), Math.cos(m.face))
          if (to) this.pass(m, to.to, to.high)
          this.charge = 0
        }
        if (pressed('trick')) this.trick(m, Math.hypot(w.x, w.z) > 0.2 ? Math.atan2(w.x, w.z) : null)
      } else if (!has) {
        this.charge = 0
        if (pressed('shoot') && m.far(ball.x, ball.z) < 3.2) this.tackle(m)
        if (pressed('trick')) this.tackle(m, true)
        if (pressed('pass')) {
          this.change()
        }
      }
    }
    if (m && pressed('special')) this.special(m)
    this.gain(this.you!, 0.012 / 60)
    this.wish = { ...w }
  }
  /** His own special thing, if his team has collected enough. */
  special(m: Man) {
    if (this.powers[m.team] < 1 || m.keeper || m.fury > 0) return
    this.powers[m.team] = 0
    m.fury = 5
    m.wind = 1
    m.stun = 0
    this.news.push({ what: 'special', who: m })
  }
  chasing = false
  /** It was shot with everything he has. */
  hot = false
  /** Where he aims at: where he steers to, or past the keeper. */
  corner(m: Man, w: { x: number }) {
    if (Math.abs(w.x) > 0.3) return Math.sign(w.x) * (0.55 + 0.45 * Math.abs(w.x))
    const k = this.men.find((q) => q.keeper && q.team !== m.team)!
    return k.x > 0.12 ? -0.85 : k.x < -0.12 ? 0.85 : this.dice() < 0.5 ? -0.85 : 0.85
  }
  /** Somebody else of his team, the nearest to the ball first. */
  change() {
    if (this.you === null) return
    const l = this.men.filter((q) => q.team === this.you && !q.keeper && q !== this.hero).sort((a, b) => a.far(this.ball.x, this.ball.z) - b.far(this.ball.x, this.ball.z))
    this.hero = l[0]
  }
}
