/** One player: his shape, his bones, and what he does right now. Whoever moves him over the field asks `pace` how fast he goes. */
import * as THREE from 'three'
import { Ball } from './ball'
import { made } from './bodies'
import { type Bone, bones, BONES, inverses, measure, type Sizes } from './body/bones'
import { clear, type Foot, lerp, mix, type Pose, soft, Spring, still, swap } from './body/pose'
import { type Reach, Rig } from './body/rig'
import { type Leg, PLAYERS } from '../players'
import { bodyOf, lookOf, type Outfit } from './looks'
import { ACTS, type Act, hugs } from './moves/acts'
import { type Skill, WITH_BALL } from './moves/skills'
import { beat, gait, type Going, lead } from './moves/gait'
import { kick, KICK } from './moves/kick'
import { type Style, styleOf } from './moves/style'

/** Everything a player can do, with its name on a button. */
export const MOVES = [
  ['stand', 'Stand'],
  ['run', 'Run'],
  ['sprint', 'Sprint'],
  ['dribble', 'Dribble'],
  ['kick', 'Kick'],
  ['cheer', 'Celebrate'],
] as const
export type Move = (typeof MOVES)[number][0]
const RUNS: Record<Move, boolean> = { stand: false, run: true, sprint: true, dribble: true, kick: false, cheer: false },
  ARMS = (['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'] as const) satisfies readonly Bone[]
const near = (now: number, to: number, pace: number, secs: number) => to + (now - to) * Math.exp(-pace * secs)

/** A foot that still stands where it was when something new began, until its turn to step has come. */
type Held = { on: boolean; foot: Foot; from: number; to: number }

export class Player {
  readonly object = new THREE.Group()
  readonly ball = new Ball()
  move: Move
  /** How fast he goes forward right now. */
  pace = 0
  /** Which way he turns while running, -1 to 1: he leans into it. */
  lean = 0
  /** Goes as fast as somebody else, and not as fast as he likes. */
  beside: number | null = null
  /** It goes exactly as fast as `beside` says: somebody else moves him, and his feet must fit. */
  led = false
  /** Where he goes, seen from where he looks: 0 = ahead, positive = to his left. */
  aside = 0
  readonly pose = still()
  private doing: { name: Act; t: number; left: boolean; hard: number } | null = null
  private was = still()
  private next = still()
  private held: [Held, Held] = [0, 1].map(() => ({ on: false, foot: still().feet[0], from: 0, to: 0 })) as never
  private arms = ARMS.map(() => new THREE.Quaternion())
  private reach: [Reach, Reach] = ['hips', 'hips']
  private going: Going = { at: 0, v: 0, aside: 0, fast: 0, ball: 0, lean: 0, swing: 1, match: 0 }
  private body?: THREE.SkinnedMesh
  readonly sizes: Sizes
  private rig: Rig
  private style: Style
  private leg: Leg
  private t = 0
  private since = 99
  private life = 0
  private hair = new Spring(210, 13)
  private sway = new Spring(120, 10)
  private high = 0
  constructor(
    readonly id: string,
    move: Move = 'stand',
    private outfit: Outfit = 'kit',
  ) {
    this.style = styleOf(id)
    this.leg = PLAYERS.find((p) => p.id === id)?.foot ?? 'right'
    this.move = move
    this.object.name = id
    this.sizes = measure(lookOf(id))
    this.rig = new Rig(bones(this.sizes), this.sizes)
    this.object.add(this.ball.object, this.rig.bones.hips)
    this.dress()
    if (RUNS[move]) this.pace = this.aim
    this.step(0)
  }
  /** Puts his body on his bones, as soon as it is there. */
  private dress() {
    if (this.body) return
    const from = made.get(bodyOf(this.id, this.outfit))
    if (!from) return
    const { rig, sizes } = this,
      b = (this.body = new THREE.SkinnedMesh(from.geometry, from.material))
    b.name = 'body'
    b.bind(new THREE.Skeleton(BONES.map((n) => rig.bones[n]), inverses(sizes)), new THREE.Matrix4())
    // where it reaches depends on the bones, and to ask every corner takes too long
    b.frustumCulled = false
    b.castShadow = b.receiveShadow = true
    this.object.add(b)
  }
  /** Changes his clothes. The bones stay the same. */
  wear(outfit: Outfit) {
    if (outfit === this.outfit) return
    this.outfit = outfit
    const to = made.get(bodyOf(this.id, outfit))
    if (this.body && to) Object.assign(this.body, { geometry: to.geometry, material: to.material })
    else if (this.body) {
      this.body.removeFromParent()
      this.body = undefined
    }
  }
  bone = (n: Bone) => this.rig.bones[n]
  /** How fast he wants to go. */
  private get aim() {
    const l = lookOf(this.id)
    if (this.beside !== null && RUNS[this.move]) return this.beside
    return this.move === 'run' ? l.run : this.move === 'sprint' ? l.sprint : this.move === 'dribble' ? l.dribble : 0
  }
  /** Begins somewhere in the middle, so that two of them never breathe together. */
  ahead(secs: number) {
    this.t += secs
    this.life += secs
    this.going.at = (secs * 0.37) % 1
    return this
  }
  /** Does something for a moment, over what he does anyway. `left` = with his left foot, or to his left side. */
  act(name: Act, { left = false, hard = 1 } = {}) {
    this.doing = { name, t: 0, left, hard }
    this.seam()
  }
  /** What he does for a moment, and for how long already. */
  get acting() {
    return this.doing
  }
  play(move: Move) {
    if (move === this.move) return
    const was = this.move
    this.move = move
    if (RUNS[was] && RUNS[move]) return
    // what he did until now fades out, and the feet go over one after the other
    mix(this.was, this.pose)
    ARMS.forEach((n, i) => this.arms[i].copy(this.rig.bones[n].quaternion))
    this.t = this.since = this.loose = 0
    this.held.forEach((h, i) => {
      Object.assign(h.foot, this.pose.feet[i])
      h.on = true
    })
    if (RUNS[move]) {
      // the left foot goes first: it is just leaving the ground
      this.going.at = 0.5
      Object.assign(this.held[0], { from: 0.02, to: 0.36 })
      Object.assign(this.held[1], { from: 0.3, to: 0.66 })
    } else {
      // the one that is in the air already goes first
      const first = this.pose.feet[1].y > this.pose.feet[0].y ? 1 : 0
      Object.assign(this.held[first], { from: 0, to: 0.26 })
      Object.assign(this.held[1 - first], { from: 0.24, to: 0.5 })
    }
  }
  step(secs: number) {
    this.dress()
    const { going: g, sizes: z } = this
    this.t += secs
    this.life += secs
    this.since += secs
    const runs = RUNS[this.move],
      went = this.pace * secs
    this.pace = this.led ? near(this.pace, this.aim, 26, secs) : near(this.pace, this.aim, runs ? 3.6 : 9, secs)
    if (!runs && this.pace < 0.02) this.pace = 0
    const l = lookOf(this.id)
    g.v = this.pace / z.s
    g.fast = near(g.fast, soft(this.pace, l.run * 1.05, l.sprint * 0.97), secs ? 6 : 1e3, secs || 1)
    g.ball = near(g.ball, +(this.move === 'dribble'), secs ? 6 : 1e3, secs || 1)
    g.lean = near(g.lean, this.lean, 4, secs)
    // the short way around
    const by = this.aside - g.aside
    g.aside += (by - Math.PI * 2 * Math.round(by / (Math.PI * 2))) * (1 - Math.exp(-11 * secs))
    g.swing = this.style.swing * (this.led ? 1.45 : 1)
    g.match = near(g.match, +this.led, secs ? 6 : 1e3, secs || 1)
    if (runs) g.at = (g.at + secs * beat(g)) % 1
    const d = this.doing
    if (runs && !d && this.tapIn !== null && this.tapIn > 0.02) {
      const off = ((((0.36 - this.tapIn * beat(g) - g.at) % 0.5) + 0.75) % 0.5) - 0.25
      g.at = (g.at + off * (1 - Math.exp(-9 * secs)) + 1) % 1
    }
    if (d) {
      d.t += secs
      const way = ACTS[d.name]
      if (d.t >= way.secs) {
        this.doing = null
        this.seam()
      }
      // whoever hits with the right foot stands on the left one: the steps hurry until that is so
      else if (runs && way.stands && d.t < 0.12) {
        const to = d.left ? 0.56 : 0.06,
          off = ((((to + d.t * beat(g) - g.at) % 1) + 1.5) % 1) - 0.5
        g.at = (g.at + off * (1 - Math.exp(-26 * secs)) + 1) % 1
      }
    }
    const p = clear(this.next)
    this.reach[0] = this.reach[1] = 'hips'
    if (runs) {
      gait(p, g, z)
      if (this.led) this.live(p, secs)
      if (g.ball > 0.01) lead(p, g, z)
      p.ball.size = soft(g.ball, 0.1, 0.7)
    } else if (this.move === 'kick') {
      kick(p, this.t, z, this.leg === 'both')
      // whoever has two good feet shows both
      if (this.leg === 'left' || (this.leg === 'both' && Math.floor(this.t / KICK) % 2)) swap(p)
    } else if (this.move === 'cheer') {
      this.style.cheer(p, this.t)
      ;[this.reach[0], this.reach[1]] = this.style.reach.cheer
    } else {
      this.style.stand(p, this.t)
      ;[this.reach[0], this.reach[1]] = this.style.reach.stand
    }
    this.hugging = near(this.hugging, +this.holds, 10, secs)
    this.blend(p, went / z.s)
    this.over()
    this.sew(secs)
    this.blink(p)
    const back = this.led ? this.weigh(secs) : null
    this.rig.apply(this.pose, this.reach)
    back?.()
    this.loosen()
    this.hang(secs)
    this.ball.put(this.pose.ball, z.s, secs, this.pace)
    // in a match there is one ball for all of them
    if (this.led) this.ball.object.visible = false
  }
  /** In a match: how he is pushed, ahead and to his left, in metres a second a second. */
  readonly push = { ahead: 0, left: 0 }
  /** In so many seconds he touches the ball: his steps come out so that a foot is there. */
  tapIn: number | null = null
  /** What he looks at, seen from where his body points: positive = to his left. */
  gaze = 0
  /** How fast he turns, positive = to his left: his head goes first, then his shoulders, and the rest follows. */
  turns = 0
  /** A keeper who waits for something, 0 to 1. */
  guard = 0
  /** He wants the ball, and shows it. */
  calls = false
  /** He has the ball in his arms. */
  holds = false
  private hugging = 0
  /** He stands with the ball: one sole lies on it. `rolls` = how far ahead of him it lies right now, in metres. */
  stops = false
  rolls = 0
  private sole = 0
  private guarded = 0
  private called = 0
  private twist = new Spring(90, 13)
  private flop = [new Spring(95, 9), new Spring(80, 9)] as const
  /** Nobody ever stands still in a match: he shifts his weight, looks around, holds his arms ready, or waves. */
  private live(p: Pose, secs: number) {
    const { going: g, life } = this,
      s = this.leg.length + this.sizes.chin * 40,
      calm = g.match * (1 - soft(g.v, 0.4, 2.6)),
      wave = (pace: number, by = 0) => Math.sin(life * pace + s + by),
      sway = 0.7 * wave(1.9) + 0.4 * wave(3.1, 2),
      [a, b] = p.arms
    p.hips.x += 0.05 * sway * calm
    p.hips.r -= 0.09 * sway * calm
    p.spine.r += 0.12 * sway * calm
    p.chest.w += 0.14 * wave(1.3, 1) * calm
    p.head.r -= 0.06 * sway * calm
    p.hips.y -= 0.022 * (1 + wave(6.2)) * calm
    a.f += (0.16 * wave(2.3) - 0.1) * calm
    b.f += (0.16 * wave(2.1, 2.4) - 0.1) * calm
    a.e += 0.2 * wave(2.7, 1) * calm
    b.e += 0.2 * wave(2.5, 3) * calm
    // standing with the ball: a foot on it, and his arms loose
    this.sole = near(this.sole, +this.stops, this.stops ? 9 : 16, secs)
    if (this.sole > 0.01) {
      const i = this.leg === 'left' ? 0 : 1,
        q = this.sole,
        f = p.feet[i],
        side = i ? -1 : 1
      f.x = lerp(f.x, 0.01, q)
      f.y = lerp(f.y, 0.235 / this.sizes.s, q)
      f.z = lerp(f.z, this.rolls / this.sizes.s + 0.03, q)
      f.p = lerp(f.p, -0.12, q)
      f.knee = lerp(f.knee, 0.3, q)
      p.feet[1 - i].x = lerp(p.feet[1 - i].x, 0.1, q)
      p.feet[1 - i].z = lerp(p.feet[1 - i].z, 0.02, q)
      p.hips.x += side * 0.07 * q
      p.hips.y += 0.05 * q
      p.hips.r += side * -0.1 * q
      p.spine.r += side * 0.12 * q
    }
    // his shoulders go into a turn before his legs do
    const w = this.twist.step(secs, Math.max(-0.42, Math.min(0.42, this.turns * 0.075))) * g.match
    p.chest.w += w
    p.spine.w += 0.5 * w
    p.head.w += 0.7 * w
    this.guarded = near(this.guarded, this.guard * g.match, 7, secs)
    const k = this.guarded
    if (k > 0.01) {
      // low and wide, on his toes, both hands open before him
      const hop = Math.abs(wave(5.4))
      p.hips.y -= (0.07 - 0.035 * hop) * k
      p.hips.p += 0.12 * k
      p.spine.p += 0.1 * k
      p.arms.forEach((m, i) => {
        m.f = lerp(m.f, 0.5 + 0.12 * wave(2.9, i * 2), k)
        m.o = lerp(m.o, 0.95 + 0.1 * wave(2.3, i), k)
        m.t = lerp(m.t, 0.15, k)
        m.e = lerp(m.e, 0.95 + 0.12 * wave(3.3, i * 3), k)
        m.hi = lerp(m.hi, -0.25, k)
        m.grip = lerp(m.grip, 0, k)
      })
      for (const f of p.feet) f.x += 0.05 * k
    }
    this.called = near(this.called, +this.calls, 5, secs)
    if (this.called > 0.01) {
      const m = p.arms[this.leg === 'left' ? 0 : 1],
        c = this.called
      m.f = lerp(m.f, 2.5, c)
      m.o = lerp(m.o, 0.35 + 0.3 * wave(9), c)
      m.e = lerp(m.e, 0.35 + 0.25 * wave(9, 1), c)
      m.grip = lerp(m.grip, 0, c)
      p.face.grin = Math.max(p.face.grin, +(c > 0.5))
      if (c > 0.5) p.face.smirk = p.face.puff = 0
    }
  }
  private tilt = [new Spring(150, 15), new Spring(170, 16)] as const
  private squash = { at: 0, v: 0 }
  private eyes = 0
  /** Something shakes him: a foot that comes down, a ball he hits. */
  jolt(hard: number) {
    this.squash.v -= hard
  }
  /** He has weight: he leans against whatever pushes him, gives way where he lands, and his head stays with the ball. Gives back how to take it away again. */
  private weigh(secs: number) {
    const { hips: h, spine, chest, head, arms } = this.pose,
      limit = (x: number, most: number) => Math.max(-most, Math.min(most, x)),
      free = this.doing && LIES.has(this.doing.name) ? 0.15 : 1,
      f = this.tilt[0].step(secs, limit(this.push.ahead * 0.044, 0.42) * free),
      l = this.tilt[1].step(secs, limit(this.push.left * 0.05, 0.46) * free),
      was = [h.x, h.y, h.z, h.p, h.r, spine.p, spine.r, chest.w, head.w, head.p, head.r, arms[0].o, arms[1].o, arms[0].f, arms[1].f, arms[0].e, arms[1].e] as const,
      H = 0.62,
      q = this.squash
    this.eyes = near(this.eyes, limit(this.gaze, 1.5) * free, 9, secs)
    h.z += Math.sin(f) * H
    h.x += Math.sin(l) * H
    h.y -= 0.42 * (f * f + l * l) + 0.02 * Math.abs(f)
    h.p += f * 0.8
    h.r -= l * 0.8
    spine.p += f * 0.2
    spine.r += l * 0.15
    chest.w += this.eyes * 0.22
    head.w += this.eyes * 0.6
    head.p -= f * 0.7
    head.r += l * 0.55
    // the arms go out where he has to hold himself
    const wide = 0.9 * Math.max(0, -f) + 0.7 * Math.abs(l)
    arms[0].o += wide * (l > 0 ? 0.6 : 1.2)
    arms[1].o += wide * (l > 0 ? 1.2 : 0.6)
    // and they are late for everything: they hang on him like ropes
    const lag = this.flop[0].step(secs, limit(this.push.ahead * 0.045, 0.6) * free),
      out = this.flop[1].step(secs, limit(this.push.left * 0.04, 0.5) * free),
      loose = this.doing ? 0.25 : 1
    arms.forEach((a, i) => {
      if (a.k) return
      a.f -= lag * 0.9 * loose
      a.o += Math.max(0, i ? out : -out) * 0.8 * loose
      a.e -= Math.abs(lag) * 0.35 * loose
    })
    // soft like clay: flat where he comes down, long when he goes up
    for (let t = Math.min(secs, 0.05); t > 1e-6; t -= 1 / 120) {
      const d = Math.min(t, 1 / 120)
      q.v += (-q.at * 520 - q.v * 22) * d
      q.at += q.v * d
    }
    const tall = 1 + limit(q.at, 0.16)
    this.object.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall))
    return () => {
      ;[h.x, h.y, h.z, h.p, h.r, spine.p, spine.r, chest.w, head.w, head.p, head.r, arms[0].o, arms[1].o, arms[0].f, arms[1].f, arms[0].e, arms[1].e] = was
    }
  }
  /** What he does for a moment comes on top. */
  private over() {
    const { doing: d, pose } = this
    if (d) {
      if (d.left) swap(pose)
      ACTS[d.name].put(pose, d.t, this.sizes, d.hard)
      const way = WITH_BALL[d.name as Skill]?.(d.t),
        b = pose.ball
      if (way && b.size) {
        // by himself he shows the way of the ball as well
        const k = soft(d.t, 0, 0.08) * (1 - soft(d.t, ACTS[d.name].secs - 0.1, ACTS[d.name].secs))
        b.x = lerp(b.x, way[0] / this.sizes.s, k)
        b.z = lerp(b.z, way[2] / this.sizes.s, k)
      }
      if (d.left) swap(pose)
      if (ACTS[d.name].head && pose.arms[0].k > 0.5) this.reach[0] = this.reach[1] = 'head'
    }
    if (this.hugging > 0.01) hugs(pose, this.hugging)
  }
  /** Where something begins or ends in the middle of something else, both are sewn together for a blink. */
  private edge = still()
  private sewn = 1
  private seam() {
    mix(this.edge, this.pose)
    this.sewn = 0
  }
  private sew(secs: number) {
    if (this.sewn >= 1) return
    this.sewn += secs / 0.13
    const { pose, edge } = this,
      { x, y, z, size } = pose.ball
    if (this.sewn < 1) mix(pose, edge, pose, soft(this.sewn))
    Object.assign(pose.ball, { x, y, z, size })
  }
  /** From what he did before to what he does now. */
  private blend(p: Pose, went: number) {
    const { since, was, pose } = this,
      k = soft(since, 0, RUNS[this.move] ? 0.32 : 0.42)
    if (k >= 1 && !this.held[0].on && !this.held[1].on) return void mix(pose, p)
    mix(pose, was, p, k)
    // the ball never lags behind a foot that touches it
    if (p.ball.size && was.ball.size > 0.5) mix2(pose.ball, was.ball, p.ball, k)
    else Object.assign(pose.ball, p.ball, { size: p.ball.size * k + was.ball.size * (1 - k) * +!p.ball.size })
    if (!p.ball.size) Object.assign(pose.ball, { x: was.ball.x, y: was.ball.y, z: was.ball.z })
    this.held.forEach((h, i) => {
      if (!h.on) return void Object.assign(pose.feet[i], p.feet[i])
      // it stands, and he goes on
      h.foot.z -= went
      if (h.foot.y > 0 && since <= h.from) h.foot.y = Math.max(0, h.foot.y - went * 0.4)
      const q = soft(since, h.from, h.to)
      mix2(pose.feet[i], h.foot, p.feet[i], q)
      const far = Math.min(1, Math.hypot(h.foot.z - p.feet[i].z, h.foot.x - p.feet[i].x) * 4)
      pose.feet[i].y += Math.sin(q * Math.PI) * 0.09 * far * (RUNS[this.move] ? 0.5 : 1)
      if (q >= 1) h.on = false
    })
  }
  /** The arms go straight from where they were, whatever they reached for. */
  private loose = 0
  private loosen() {
    const k = soft(this.since, 0, 0.42),
      // a bit of the rest of the way in every picture: seen from the beginning, the short way around may change its side
      more = (k - this.loose) / Math.max(1e-3, 1 - this.loose)
    this.loose = k
    if (k >= 1) return
    ARMS.forEach((n, i) => {
      const q = this.rig.bones[n].quaternion
      q.copy(this.arms[i].slerp(q, more))
    })
  }
  private blink(p: Pose) {
    const t = this.life % 3.7,
      shut = t > 3.5 ? Math.sin(((t - 3.5) / 0.2) * Math.PI) : 0,
      f = this.pose.face
    f.lidL = lerp(f.lidL, 1, shut)
    f.lidR = lerp(f.lidR, 1, shut)
    // what is swapped is never half of both
    if (this.since < 0.5) for (const n of ['smirk', 'grin', 'puff', 'arcs'] as const) f[n] = this.since < 0.14 ? this.was.face[n] : p.face[n]
  }
  /** Hair and cloth come after everything else. */
  private hang(secs: number) {
    const y = this.pose.hips.y,
      up = secs ? (y - this.high) / secs : 0
    this.high = y
    const hair = this.hair.step(secs, Math.max(-1, Math.min(1, up * 0.34)) - this.going.fast * 0.3 * +RUNS[this.move]),
      sway = this.sway.step(secs, Math.max(-0.5, Math.min(0.5, -up * 0.16)) + 0.012 * this.pace)
    this.rig.bones.hair.quaternion.setFromEuler(TURN.set((this.pose.hair + hair) * 0.4, 0, 0))
    this.rig.bones.tuft.quaternion.setFromEuler(TURN.set((this.pose.hair + hair) * 0.8, 0, 0))
    this.rig.cloth(Math.max(0, sway), -this.pose.hips.r * 0.5)
  }
  /** How long one round of what he does takes, for films. */
  static long = (id: string, m: Move) => (m === 'kick' ? KICK : m === 'cheer' ? styleOf(id).long : m === 'stand' ? 6.2 : 2)
}
const LIES = new Set<Act>(['dive', 'slide', 'fall', 'knees', 'scoop', 'sad', 'overhead', 'flip', 'nod'])
const TURN = new THREE.Euler()
function mix2<T extends object>(out: T, a: T, b: T, k: number) {
  for (const n in out) (out as Record<string, number>)[n] = lerp((a as Record<string, number>)[n], (b as Record<string, number>)[n], k)
}
