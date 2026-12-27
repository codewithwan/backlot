/** A match as one sees it: ten players, the ball, the marks on the ground, and the camera beside the field. What happens stands in src/match. */
import type { Keys, Sun } from 'backlot'
import * as THREE from 'three'
import { PITCH, ROUND } from '../match/ball'
import { turned } from '../match/man'
import { deep } from '../match/wet'
import { type Kick, Match, type News, nothing } from '../match/match'
import { PLAYERS, TEAMS } from '../players'
import values from '../values.json'
import { Ball, type Kind } from './ball'
import type { Dust } from './dust'
import { hear, match as sounds } from './hear'
import type { Outfit } from './looks'
import type { Move, Player } from './player'

const ease = (now: number, to: number, pace: number, secs: number) => to + (now - to) * Math.exp(-pace * secs),
  clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)),
  soft = (k: number) => k * k * (3 - 2 * k)
/** What the screen shows of it. */
export type State = { score: readonly [number, number]; left: number; golden: boolean; phase: Match['phase']; /** He has the ball, so the buttons do something else. */ ball: boolean; /** Whom you play, and whether his special thing can be used, or goes on. */ hero: string; ready: boolean; fury: boolean; /** The ball is somebody else's: 0 = far away, 1 = can be taken, 2 = lies free. */ prey: 0 | 1 | 2; theirs: boolean; shout: string; loud: string; /** Nobody has to press anything. */ auto: boolean; /** Everything stands still until somebody goes on. */ paused: boolean; /** He stands with the ball and aims: after what, or "keeper" with it in his arms. */ aims: '' | Kick | 'keeper' }
/** The stick and the buttons on the screen, for a finger or a mouse. */
export type Pad = { x: number; y: number; sprint: boolean; shoot: boolean; pass: boolean; trick: boolean; special: boolean }
export type Place = { scene: THREE.Object3D; sun: Pick<Sun, 'follow' | 'reach'>; front: THREE.DirectionalLight; dust: Dust; keys: Keys; /** The neighbours around it. */ crowd?: { glad: number; heat: number; groan: number }; players: ReadonlyMap<string, Player> }
export type Rules = { kind: Kind; wear: Outfit; hero: string; /** Nobody plays himself: it is only looked at. */ alone?: boolean; seed?: number; auto?: boolean; /** Water stands on the field. */ wet?: boolean }

const flat = (inner: number, outer: number) => new THREE.RingGeometry(inner, outer, 28).rotateX(-Math.PI / 2),
  paint = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })

/** A ring with four gaps. */
function quarters(inner: number, outer: number) {
  const at: number[] = []
  for (let i = 0; i < 4; i++) {
    const l = new THREE.RingGeometry(inner, outer, 7, 1, i * (Math.PI / 2) + 0.22, Math.PI / 2 - 0.44).toNonIndexed()
    at.push(...l.attributes.position.array)
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).rotateX(-Math.PI / 2)
}
/** What hangs over the world on the screen, and what lies on the small map. The page gives the boxes, and they are moved here without asking React. */
export type Pin = 'me' | 'prey' | 'power' | 'wind' | `dot${number}` | 'dotBall'

export class Street {
  readonly match: Match
  readonly pad: Pad = { x: 0, y: 0, sprint: false, shoot: false, pass: false, trick: false, special: false }
  private tell: (s: State) => void = () => {}
  /** `tell` is told now, and whenever something on the screen has to change. */
  listen(tell: (s: State) => void) {
    this.tell = tell
    this.told = ''
    this.say(0)
  }
  private ball: Ball
  private rings: THREE.InstancedMesh[]
  private marks = new THREE.Group()
  private mine: THREE.Mesh
  private arrow: THREE.Mesh
  private bar: THREE.Mesh
  private trail: THREE.InstancedMesh
  private prey: THREE.Mesh
  private target: THREE.Mesh
  private way: THREE.Mesh
  private line: THREE.Mesh
  private lined = 0
  private fill: THREE.Mesh
  private did = new Map<string, unknown>()
  private went = new Map<string, { x: number; z: number }>()
  private ways = new Map<string, number>()
  private faced = new Map<string, number>()
  private since = new Map<string, number>()
  private down = new Map<string, [boolean, boolean]>()
  private look = new THREE.Vector3(0, 0.5, 0)
  private eye = new THREE.Vector3()
  private first = true
  private close = 0
  private shout = ''
  private loud = ''
  /** Whom you played until now. */
  private was: Match['hero'] = null
  private near: 0 | 1 | 2 = 0
  private quiet = 0
  private told = ''
  private shake = 0
  private t = 0
  constructor(
    readonly at: Place,
    rules: Rules,
  ) {
    const team = TEAMS.findIndex((t) => t.id === PLAYERS.find((p) => p.id === rules.hero)!.team) as 0 | 1
    this.match = new Match({ kind: rules.kind, you: rules.alone ? null : team, hero: rules.hero, seed: rules.seed ?? 1 + Math.floor(Math.random() * 1e6), wet: rules.wet })
    this.match.auto = !!rules.auto
    this.ball = new Ball(rules.kind)
    this.rings = TEAMS.map((t) => {
      const m = new THREE.InstancedMesh(flat(0.25, 0.3), paint(values[t.id].shirt, 0.75), 5)
      m.frustumCulled = false
      return m
    })
    const own = values[TEAMS[team].id].trim
    this.mine = new THREE.Mesh(flat(0.31, 0.4), paint('#fff6de', 0.9))
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.13, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd75e' }))
    this.bar = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.1), paint('#3a2518', 0.75))
    this.fill = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.055), new THREE.MeshBasicMaterial({ color: own }))
    this.trail = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), paint('#fff6de', 0.3), this.path.length)
    this.trail.frustumCulled = false
    // four pieces of a ring that turn around the ball somebody else has
    this.prey = new THREE.Mesh(quarters(0.27, 0.36), paint('#ffcf4a', 0.95))
    // who would get the ball, where a throw goes, and where somebody was offside
    this.target = new THREE.Mesh(quarters(0.34, 0.42), paint('#6be08e', 0.95))
    const at0: number[] = []
    for (let i = 0; i < 4; i++) {
      const [z, w] = [0.55 + i * 0.42, 0.2 - i * 0.015]
      at0.push(w, 0, z, -w, 0, z, 0, 0, z + 0.3)
    }
    this.way = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at0, 3)), paint('#ffcf4a', 0.95))
    this.line = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.x * 2, 0.1).rotateX(-Math.PI / 2), paint('#ff3b46', 0.9))
    this.marks.add(...this.rings, this.mine, this.arrow, this.bar, this.fill, this.trail, this.prey, this.target, this.way, this.line)
    this.marks.children.forEach((m, i) => {
      m.renderOrder = 3 + i
      m.userData.lens = false
    })
    at.scene.add(this.ball.object, this.marks)
    at.sun.reach(13)
    for (const m of this.match.men) {
      const p = at.players.get(m.who.id)!
      p.led = true
      p.lean = 0
      p.wear(rules.wear)
      p.play('stand')
      p.object.userData.lens = false
      at.scene.add(p.object)
    }
  }
  /** The world as it was before. */
  drop() {
    this.ball.object.removeFromParent()
    this.marks.removeFromParent()
    this.at.sun.reach(9)
    for (const p of this.at.players.values()) Object.assign(p, { led: false, beside: null, aside: 0 }).object.scale.setScalar(1)
  }
  private pins = new Map<Pin, HTMLElement>()
  pin = (n: Pin) => (el: HTMLElement | null) => void (el ? this.pins.set(n, el) : this.pins.delete(n))
  /** So long everything nearly stands still, or is slow. */
  private freeze = 0
  private slow = 0
  paused = false
  pause(is = !this.paused) {
    if (this.match.phase === 'end') is = false
    this.paused = is
    this.say(0)
  }
  step(real: number, camera: THREE.PerspectiveCamera) {
    if (this.at.keys.hit('Escape', 'KeyP')) this.pause()
    if (this.paused) return this.film(0, camera)
    const { match: g, at } = this,
      secs = real * (this.freeze > 0 ? 0.08 : this.slow > 0 ? 0.35 : 1)
    this.freeze -= real
    this.slow -= real
    this.t += secs
    this.was = g.hero
    if (this.at.keys.hit('KeyO')) this.auto()
    g.step(secs, this.wish())
    for (const n of g.news) this.hear(n)
    // the closer to a goal, the louder it gets
    if (at.crowd && g.phase === 'play') at.crowd.heat = Math.max(at.crowd.heat, clamp((Math.abs(g.ball.z) - 5.5) / 5, 0, 0.8))
    this.men(secs)
    this.roll(secs)
    this.sign(camera)
    this.film(real, camera)
    at.dust.step(secs)
    this.hang(camera)
    this.say(real)
  }
  /** Somebody plays, or they all play by themselves. */
  auto() {
    const g = this.match
    if (g.you === null) return
    g.auto = !g.auto
    this.cry(g.auto ? 'Auto is on' : 'You play', 1.2)
  }
  private wish() {
    const { keys } = this.at,
      { pad } = this,
      w = nothing(),
      k = keys.way(),
      [x, y] = [k.x || pad.x, k.y || pad.y],
      l = Math.max(1, Math.hypot(x, y)),
      on = (...c: string[]) => keys.held(...c) || keys.hit(...c)
    // the camera looks along -x: right on the screen is -z, and up is -x
    w.x = -y / l
    w.z = -x / l
    w.sprint = pad.sprint || keys.held('ShiftLeft', 'ShiftRight', 'KeyI')
    w.pass = pad.pass || on('KeyJ', 'KeyZ')
    w.shoot = pad.shoot || on('KeyK', 'KeyX', 'Space')
    w.trick = pad.trick || on('KeyL', 'KeyC')
    w.special = pad.special || on('KeyU', 'KeyE', 'KeyV')
    return w
  }
  private say(secs: number) {
    const g = this.match
    this.quiet -= secs
    if (this.quiet <= 0 && g.phase !== 'end') this.shout = ''
    const s: State = { score: [...g.score], left: Math.max(0, Math.ceil(g.left)), golden: g.golden, phase: g.phase, ball: g.owner === g.hero, hero: g.hero?.who.id ?? '', ready: g.power >= 1, fury: (g.hero?.fury ?? 0) > 0, prey: this.near, theirs: !!g.owner && g.owner.team !== g.you, shout: this.shout, loud: this.loud, auto: g.auto, paused: this.paused, aims: g.aims && g.owner === g.hero && !g.auto ? (g.piece?.what ?? 'keeper') : '' },
      key = JSON.stringify(s)
    if (key === this.told) return
    this.told = key
    this.tell(s)
  }
  private cry(words: string, secs: number, loud = '') {
    // nothing small over something large
    if (this.quiet > 0 && this.loud && !loud) return
    ;[this.shout, this.quiet, this.loud] = [words, secs, loud]
  }
  private hear(n: News) {
    sounds(n, this.match.ball.wet)
    const { dust, crowd } = this.at,
      { match: g, was } = this,
      // the neighbours see everything
      stirs = { goal: 1.5, special: 0.45, overhead: 0.7, end: 1.5 }[n.what as string] ?? 0
    if (crowd) {
      crowd.glad = Math.max(crowd.glad, stirs)
      if (n.what === 'post' || n.what === 'save') crowd.groan = 0.9
      if (n.what === 'trick' || n.what === 'won') crowd.heat = 1
    }
    if (n.what === 'goal') {
      this.cry(n.who ? `GOOOAL! ${n.who.who.name}` : 'GOAL! Own goal', 3.6, n.team === (g.you ?? 0) ? 'ours' : 'theirs')
      this.shake = 1
      this.slow = 0.7
    } else if (n.what === 'trick') {
      this.cry(`${NAMES[n.how]}, ${n.who.who.name}!`, 1)
      if (n.who === g.hero) this.slow = 0.25
    } else if (n.what === 'overhead') {
      this.cry(`OVERHEAD KICK! ${n.who.who.name}`, 1.5, 'overhead')
      this.slow = 0.55
      this.shake = 0.8
      this.freeze = 0.05
    } else if (n.what === 'nod') {
      this.cry(`Header, ${n.who.who.name}!`, 1)
      if (n.who === g.hero) this.slow = 0.2
    } else if (n.what === 'slip') {
      this.cry('Slipped!', 0.9)
      dust.splash(n.x, n.z, 1)
    } else if (n.what === 'special') {
      this.cry(`${n.who.who.trick}!`, 1.7, 'special')
      this.slow = 0.5
      this.shake = 0.6
    } else if (n.what === 'won') {
      for (let i = 0; i < 4; i++) dust.puff(n.from.x + Math.sin(i * 2) * 0.2, n.from.z + Math.cos(i * 2) * 0.2, 0.9)
      if (n.who === g.hero || n.from === was) {
        this.freeze = 0.07
        this.shake = 0.7
        this.cry(n.who.team === g.you ? 'Got it!' : 'Lost it!', 0.9)
      }
    } else if (n.what === 'bump') {
      this.shake = Math.max(this.shake, 0.5 * n.hard)
      if (g.hero && g.hero.far(n.x, n.z) < 1.5) this.freeze = 0.04
      for (const m of g.men) if (m.far(n.x, n.z) < 0.7) at0(this, m.who.id)
    } else if (n.what === 'missed') {
      if (n.who === g.hero) this.cry('Too late!', 0.6)
    }
    else if (n.what === 'golden') this.cry('Next goal wins!', 2.4, 'golden')
    else if (n.what === 'out') this.cry({ throwin: 'Out! Throw-in', corner: 'Corner', goalkick: 'Goal kick', freekick: 'Free kick' }[n.piece] + ' for ' + TEAMS[n.team].name, 1.6)
    else if (n.what === 'offside') {
      this.cry(`Offside! ${n.who.who.name}`, 2.2, 'flag')
      this.line.position.set(0, 0.02, n.line)
      this.lined = 2.6
    }
    else if (n.what === 'whistle') this.cry('Play!', 0.8)
    else if (n.what === 'save') this.cry(n.hard > 0.55 ? 'Parried!' : 'Caught!', 0.9)
    else if (n.what === 'post') this.cry('Off the post!', 1.1)
    if ('hard' in n && n.what === 'kick' && n.hard > 0.5) this.shake = Math.max(this.shake, n.hard * 0.4)
    if ('hard' in n && n.what !== 'pass') for (let i = 0; i < (n.what === 'tackle' ? 3 : 1); i++) dust.puff(n.x + (i - 1) * 0.15, n.z, 0.4 + 0.6 * n.hard)
  }
  private men(secs: number) {
    const { match: g, at } = this
    for (const m of g.men) {
      const p = at.players.get(m.who.id)!,
        o = p.object,
        v = m.speed,
        has = g.owner === m && !g.inHands && g.phase !== 'set'
      let move: Move = m.glad ? 'cheer' : has && v > 0.3 ? 'dribble' : v > m.run * 1.12 ? 'sprint' : 'run'
      if (!m.glad && g.phase === 'end') move = 'stand'
      // nothing for less than a blink: around a limit it would go to and fro
      const since = (this.since.get(m.who.id) ?? 9) + secs
      if (move !== p.move && move !== 'cheer' && since < 0.26) move = p.move
      this.since.set(m.who.id, move === p.move ? since : 0)
      let face = m.face
      if (m.doing?.name === 'roulette') face += (m.doing.left ? 1 : -1) * Math.PI * 2 * soft(Math.min(1, m.doing.t / 0.6))
      o.position.set(m.x, 0, m.z)
      o.rotation.y = face
      p.beside = v
      p.tapIn = has && v > 0.5 && !m.loose ? m.tap : null
      p.aside = v > 0.3 && m.doing?.name !== 'roulette' ? turned(Math.atan2(m.vx, m.vz) - m.face) : 0
      p.lean = 0
      p.play(move)
      p.holds = g.owner === m && g.held && g.phase === 'play' && !(m.doing && ((m.doing.name === 'dive' && m.doing.t < 0.62) || (m.doing.name === 'scoop' && m.doing.t < 0.35) || m.doing.name === 'throw'))
      p.stops = has && g.phase === 'play' && g.rest > 0.12 && !m.doing
      if (has) p.rolls = Math.hypot(g.ball.x - m.x, g.ball.z - m.z)
      // a sharp turn with the ball goes through all of him
      const old0 = this.ways.get(m.who.id),
        way = v > 1.6 ? Math.atan2(m.vx, m.vz) : null
      if (way !== null && old0 !== undefined && has) {
        const by = turned(way - old0)
        if (Math.abs(by) > 0.55 && !m.doing && !p.acting) {
          p.act('cut', { left: by < 0 })
          p.jolt(1.4)
          at.dust.puff(m.x, m.z, 0.9)
          this.ways.set(m.who.id, way)
        } else this.ways.set(m.who.id, old0 + by * (1 - Math.exp(-5 * secs)))
      } else if (way !== null) this.ways.set(m.who.id, way)
      // a keeper is ready when it comes near, and whoever stands alone wants it
      p.guard = m.keeper && g.owner !== m && !m.glad && g.phase !== 'goal' ? 0.35 + 0.65 * clamp((15 - m.far(g.ball.x, g.ball.z)) / 7, 0, 1) : 0
      const mate = g.owner && g.owner !== m && g.owner.team === m.team && !m.keeper && !g.owner.keeper
      p.calls = !!mate && v < 2.8 && (Math.floor(this.t / 1.7) + g.men.indexOf(m)) % 4 === 0 && g.others(m).every((q) => q.far(m.x, m.z) > 1.7)
      p.turns = turned(face - (this.faced.get(m.who.id) ?? face)) / Math.max(secs, 1e-3)
      this.faced.set(m.who.id, face)
      if (m.doing?.name === 'roulette') p.turns = 0
      if (m.doing !== (this.did.get(m.who.id) ?? null)) {
        this.did.set(m.who.id, m.doing)
        if (m.doing) {
          p.act(m.doing.name, m.doing)
          p.jolt(1.2)
        }
      }
      // what pushes him, as he feels it
      const old = this.went.get(m.who.id) ?? { x: m.vx, z: m.vz },
        [ax, az] = [(m.vx - old.x) / Math.max(secs, 1e-3), (m.vz - old.z) / Math.max(secs, 1e-3)],
        [sin, cos] = [Math.sin(m.face), Math.cos(m.face)]
      this.went.set(m.who.id, { x: m.vx, z: m.vz })
      p.push.ahead = ax * sin + az * cos
      p.push.left = ax * cos - az * sin
      p.gaze = m.glad ? 0 : turned(Math.atan2(g.ball.x - m.x, g.ball.z - m.z) - face)
      // he brakes: his feet scrape over the ground
      if (v > 1.6 && ax * m.vx + az * m.vz < -13 * v && !m.doing && Math.random() < secs * 14) at.dust.puff(m.x + (m.vx / v) * 0.25, m.z + (m.vz / v) * 0.25, 0.8)
      p.step(secs)
      const was = this.down.get(m.who.id) ?? [true, true]
      p.pose.feet.forEach((f, i) => {
        const now = f.y < 0.012
        if (now && !was[i]) {
          p.jolt(0.25 + 0.16 * v)
          if (this.match.ball.wet && deep(m.x, m.z) > 0) {
            at.dust.splash(m.x, m.z, Math.min(1, 0.15 + v / 5))
            hear('splash', 0.2 + v / 7, 0.14)
          }
          else if (v > 2.6) at.dust.puff(m.x, m.z, Math.min(1, v / 7))
        }
        was[i] = now
      })
      if ((m.doing?.name === 'knees' || (m.doing?.name === 'fall' && m.doing.t > 0.3)) && v > 0.8) at.dust.puff(m.x, m.z, 1)
      if (m.doing?.name === 'slide' && m.doing.t > 0.15 && v > 1.2) at.dust.puff(m.x + Math.sin(m.face) * 0.4, m.z + Math.cos(m.face) * 0.4, 0.9)
      this.down.set(m.who.id, was)
    }
  }
  private roll(secs: number) {
    const { ball: b, hot, owner: o, inHands } = this.match,
      fast = Math.hypot(b.vx, b.vy, b.vz)
    // in his hands it is where his hands are
    const arms = o && (inHands || (this.match.phase === 'set' && this.match.piece!.on > 0 && this.match.held)) ? o : null,
      at = this.spot.set(b.x, b.y, b.z)
    if (arms) {
      const p = this.at.players.get(arms.who.id)!
      p.object.updateMatrixWorld(true)
      p.bone('handL').getWorldPosition(at)
      p.bone('handR').getWorldPosition(this.look2)
      at.add(this.look2).multiplyScalar(0.5)
      at.y += at.y > 1.05 ? 0.07 : 0.02
      at.x += Math.sin(arms.face) * 0.05
      at.z += Math.cos(arms.face) * 0.05
    }
    // from one to the other it never jumps: what lies between them goes away little by little
    const { off } = this
    if (arms !== this.arms) {
      off.copy(this.ball.object.position).sub(at)
      if (off.length() > 1.6) off.setScalar(0)
      this.arms = arms
      this.lets = !arms
    }
    off.multiplyScalar(Math.exp(-(this.lets ? 9 : 15) * secs))
    this.ball.roll(at.x + off.x, Math.max(ROUND, at.y + off.y), at.z + off.z)
    // through a puddle it throws up water
    this.sprays -= secs
    if (b.wet && b.y < ROUND + 0.06 && fast > 1.4 && this.sprays < 0 && deep(b.x, b.z) > 0) {
      this.sprays = 0.05
      this.at.dust.splash(b.x, b.z, Math.min(1, fast / 11))
    }
    // a hard shot draws a line behind it
    this.beat += secs
    if (this.beat > 0.014) {
      this.beat = 0
      this.path.pop()
      const h = this.match.hero
      if (h && h.fury > 0) this.path.unshift({ x: h.x, y: 0.12 + 0.5 * (0.5 + 0.5 * Math.sin(this.t * 31)), z: h.z, on: 1.5 })
      else
        this.path.unshift({ x: b.x, y: b.y, z: b.z, on: !this.match.owner && fast > (hot ? 3 : 8.5) ? (hot ? 1.7 : 0.8) : 0 })
      ;(this.trail.material as THREE.MeshBasicMaterial).color.set(hot || (h && h.fury > 0) ? '#ffb02e' : '#fff6de')
      this.path.forEach((q, i) => {
        const s = Math.max(1e-4, 0.1 * q.on * (1 - i / this.path.length))
        this.trail.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(q.x, q.y, q.z))
      })
      this.trail.instanceMatrix.needsUpdate = true
    }
  }
  /** Who has it in his hands, and how far the ball that is shown still is from where it belongs. */
  private arms: Match['owner'] = null
  private lets = false
  private sprays = 0
  private off = new THREE.Vector3()
  private look2 = new THREE.Vector3()
  private beat = 0
  private path = Array.from({ length: 22 }, () => ({ x: 0, y: 0, z: 0, on: 0 }))
  private m = new THREE.Matrix4()
  /** Whose man is whose, and whom you play. */
  private sign(camera: THREE.PerspectiveCamera) {
    const { match: g, m } = this,
      h = g.hero,
      n = [0, 0]
    for (const q of g.men) this.rings[q.team].setMatrixAt(n[q.team]++, m.makeTranslation(q.x, 0.012, q.z))
    for (const r of this.rings) r.instanceMatrix.needsUpdate = true
    // nobody needs them while somebody is glad
    for (const r of this.rings) r.visible = this.close < 0.3
    const there = !!h && (g.phase === 'play' || g.phase === 'ready' || g.phase === 'set')
    this.lined -= 1 / 60
    this.line.visible = this.lined > 0
    const aims = there && g.aims && g.owner === h
    this.way.visible = aims
    if (aims) {
      this.way.position.set(g.ball.x, 0.02, g.ball.z)
      this.way.rotation.y = g.points
      this.way.scale.setScalar(1 + 0.07 * Math.sin(this.t * 9))
    }
    // whoever would get it now
    if (this.turn % 5 === 0) {
      const w = this.wish(),
        l = Math.hypot(w.x, w.z),
        a = g.aims ? g.points : l > 0.2 ? Math.atan2(w.x, w.z) : (h?.face ?? 0)
      this.mate = there && h && g.owner === h && !g.auto ? (g.mate(h, Math.sin(a), Math.cos(a))?.to ?? null) : null
    }
    this.target.visible = !!this.mate && g.owner === h
    if (this.mate) {
      this.target.position.set(this.mate.x, 0.018, this.mate.z)
      this.target.rotation.y = this.t * 3
    }
    this.mine.visible = this.arrow.visible = there
    this.bar.visible = this.fill.visible = there && g.charge > 0
    const o = g.owner,
      far = h && o && o.team !== h.team && !g.held && g.phase === 'play' ? h.far(g.ball.x, g.ball.z) : 99
    this.near = far > 4 ? 0 : g.open && far < 2.4 ? 2 : far < 1.9 ? 1 : 0
    this.prey.visible = far < 4.5
    if (this.prey.visible) {
      const s = this.near === 2 ? 1.35 + 0.16 * Math.sin(this.t * 26) : this.near ? 1.1 : 0.9
      this.prey.position.set(g.ball.x, 0.016, g.ball.z)
      this.prey.rotation.y = this.t * (this.near === 2 ? 7 : 2)
      this.prey.scale.setScalar(s)
      ;(this.prey.material as THREE.MeshBasicMaterial).color.set(this.near === 2 ? '#35f08c' : this.near ? '#ffcf4a' : '#fff6de')
    }
    if (!h || !there) return
    const top = this.at.players.get(h.who.id)!.sizes.chin * 1.36
    this.mine.position.set(h.x, 0.014, h.z)
    // with his special thing the ring burns
    const burns = h.fury > 0
    this.mine.scale.setScalar(burns ? 1.25 + 0.12 * Math.sin(this.t * 22) : 1)
    ;(this.mine.material as THREE.MeshBasicMaterial).color.set(burns ? '#ff9a2e' : '#fff6de')
    this.arrow.position.set(h.x, top + 0.16 + 0.03 * Math.sin(this.t * 5), h.z)
    this.arrow.rotation.y = this.t * 2
    for (const q of [this.bar, this.fill]) {
      q.position.set(h.x, top + 0.62, h.z)
      q.quaternion.copy(camera.quaternion)
    }
    this.fill.scale.x = Math.max(0.02, g.charge)
    // it fills from the left: that is +z here
    this.fill.position.z += 0.3 * (1 - g.charge)
    this.fill.position.x += 0.01
  }
  private mate: Match['hero'] = null
  private spot = new THREE.Vector3()
  /** Names over heads, the key over the ball, bars that move all the time, and the small map. */
  private hang(camera: THREE.PerspectiveCamera) {
    const { match: g, pins, spot } = this,
      h = g.hero,
      put = (n: Pin, x: number, y: number, z: number, on: boolean) => {
        const el = pins.get(n),
          box = el?.parentElement
        if (!el || !box) return
        el.style.opacity = on ? '1' : '0'
        if (!on) return
        spot.set(x, y, z).project(camera)
        el.style.transform = `translate(${((spot.x * 0.5 + 0.5) * box.clientWidth).toFixed(1)}px, ${((0.5 - spot.y * 0.5) * box.clientHeight).toFixed(1)}px)`
      }
    if (!pins.size) return
    camera.updateMatrixWorld()
    const plays = g.phase === 'play' || g.phase === 'ready' || g.phase === 'set'
    if (h) put('me', h.x, this.at.players.get(h.who.id)!.sizes.chin * 1.36 + 0.3, h.z, plays)
    put('prey', g.ball.x, 0.34, g.ball.z, this.near > 0 && plays)
    if (++this.turn % 4) return
    const wide = (n: Pin, k: number) => {
      const el = pins.get(n)
      if (el) el.style.width = `${Math.round(k * 100)}%`
    }
    wide('power', g.power)
    wide('wind', h?.wind ?? 1)
    const dot = (n: Pin, x: number, z: number) => {
      const el = pins.get(n)
      if (!el) return
      el.style.left = `${(50 - (z / PITCH.wallZ) * 47).toFixed(1)}%`
      el.style.top = `${(50 + (x / PITCH.wallX) * 46).toFixed(1)}%`
    }
    g.men.forEach((m, i) => dot(`dot${i}`, m.x, m.z))
    dot('dotBall', g.ball.x, g.ball.z)
  }
  private turn = 0
  private film(secs: number, camera: THREE.PerspectiveCamera) {
    const { match: g, look, eye, at } = this,
      { play } = values,
      s = g.phase === 'goal' && g.t > 0.9 ? g.scorer : null,
      h = g.hero ?? g.owner,
      dt = this.first ? 10 : secs
    this.first = false
    this.close = ease(this.close, s ? 1 : 0, s ? 2.2 : 3.5, dt)
    this.shake = ease(this.shake, 0, 4, secs)
    // mostly the ball, a little of him, and a little ahead of both
    const mid = h ? 0.28 : 0,
      x = g.ball.x * (1 - mid) + (h?.x ?? 0) * mid,
      z = g.ball.z * (1 - mid) + (h?.z ?? 0) * mid + clamp(g.ball.vz, -7, 7) * 0.16
    look.x = ease(look.x, s ? s.x - 0.2 : clamp(x, -PITCH.x, PITCH.x) * (g.piece?.what === 'corner' ? 0.3 : 0.72), 3, dt)
    look.z = ease(look.z, s ? s.z : clamp(z, -8.6, 8.6), 3.4, dt)
    look.y = ease(look.y, s ? 0.75 : 0.5, 3, dt)
    const k = soft(clamp(this.close, 0, 1)),
      // a narrow window sees less to both sides: further back then
      wide = Math.max(1, 1.45 / camera.aspect),
      far = (play.far * (1 - k) + (g.t > 2.9 ? 4.6 : 6) * k) * wide,
      // behind the camera are houses: it goes up rather than back
      high = Math.min(17, play.high * (0.3 + 0.7 * wide)) * (1 - k) + 1.55 * k
    eye.set(Math.min(look.x + far, 15.2 + Math.min(1.6, (wide - 1) * 3)), high, look.z * (1 - 0.06 * (1 - k)))
    const q = this.shake * 0.06
    camera.position.set(eye.x + q * Math.sin(this.t * 47), eye.y + q * Math.sin(this.t * 39 + 1), eye.z)
    camera.lookAt(look.x, look.y, look.z)
    at.front.position.set(1, 0.7, 0.1)
    at.front.target.position.set(0, 0, 0)
    at.sun.follow(HERE.set(look.x * 0.8, 0, look.z))
  }
}
/** What people call it. */
const NAMES: Record<string, string> = { stepover: 'Step over', croqueta: 'Quick feet', roulette: 'Spinning top', flick: 'Sombrero' }
/** A hit goes through his body. */
const at0 = (s: Street, id: string) => s.at.players.get(id)?.jolt(3)
const HERE = new THREE.Vector3()
