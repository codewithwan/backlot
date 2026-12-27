/** Where players are shown: one of them on the field, the evening around him, and a camera that goes along. It knows nothing about menus. */
import { Keys, Sun, type World } from 'backlot'
import * as THREE from 'three'
import { PLAYERS } from '../players'
import { Dust } from './dust'
import { field } from './field'
import { around, hear } from './hear'
import { FROM } from './layout'
import type { Kind } from './ball'
import type { Outfit } from './looks'
import { type Move, Player } from './player'
import { type Rules, Street } from './street'
import { CAMERA, LIGHT } from './values'
import { airOf, type Mood, Weather } from './weather'

const ease = (now: number, to: number, pace: number, secs: number) => to + (now - to) * Math.exp(-pace * secs)
/** From which side each thing is seen best, away from his front and to his left. */
const SIDE: Record<Move, number> = { stand: 0.32, run: 0.85, sprint: 1.0, dribble: 0.7, kick: 0.95, cheer: 0.2 }

const teamOf = (id: string) => PLAYERS.find((p) => p.id === id)?.team
/** Where each of them stands while another one is shown: outside the round he runs, looking in. x, z, and which way. */
const SPOTS = Object.fromEntries(
  (
    [
      ['ujang', -7.9, -6.1], ['udin', -9.6, -4.4], ['togar', -8.6, -5.5], ['slamet', -1.3, -9.9], ['epen', -6.4, -7.4],
      ['cecep', 1.2, 9.9], ['made', 8.4, 3.2], ['rizal', 8.7, 1.7], ['baso', 6.3, -6.6], ['jali', 7.6, 5],
    ] as const
  ).map(([id, x, z]) => [id, [x, z, Math.atan2(-x, -z) + 0.35 * Math.sin(x * 3)] as const]),
)

/** For every page, in a wide window and in a high one: how much is covered at the right and at the bottom, and how near he is. */
const ROOM = {
  title: { wide: [-0.36, 0, 1], high: [0, 0.02, 0.8] },
  who: { wide: [0.12, 0.1, 1], high: [0, 0.14, 0.62] },
  match: { wide: [-0.4, 0, 1], high: [0, 0.3, 0.72] },
} as const
export class Show implements World {
  readonly scene = new THREE.Scene()
  player!: Player
  /** What lies over him: he stands in the middle of the rest. */
  page: keyof typeof ROOM = 'title'
  /** The share of the width that is covered on the right side (less than nothing: on the left), and of the height at the bottom (or at the top). */
  private covered = 0
  private under = 0
  /** Everybody who is here, and where the others stand and watch. */
  private known = new Map<string, Player>()
  /** A match, as long as one is played. */
  street: Street | null = null
  private keys = new Keys()
  private sun = new Sun({ from: FROM, color: LIGHT.sun, strength: LIGHT.sunPower, around: 9 })
  private front = new THREE.DirectionalLight(LIGHT.air, LIGHT.front)
  private dust = new Dust()
  private ground = field()
  private round = new THREE.HemisphereLight(LIGHT.air, LIGHT.ground, LIGHT.airPower)
  readonly weather = new Weather({ scene: this.scene, sun: this.sun, front: this.front, round: this.round, ground: this.ground.ground })
  private heading = 0
  /** Where the camera stands around him, and how far somebody has turned it by hand. */
  private side = SIDE.stand
  private hand = 0
  private pull = 0
  private look = new THREE.Vector3(0, 1, 0)
  private down: [boolean, boolean] = [true, true]
  private first = true
  constructor(id = PLAYERS[0].id, move: Move = 'stand', mood: Mood = 'afternoon') {
    this.scene.add(this.sun, this.front, this.round, this.ground.object, this.dust.object, this.weather.object)
    this.weather.thunder = () => hear('thunder')
    this.air(mood)
    this.choose(id, move)
    for (const p of PLAYERS) this.rest(p.id)
    // the middle of the round he runs is the middle of the field
    this.player.object.position.x = -CAMERA.round
  }
  /** How it is filmed: that belongs to the evening. */
  grade = { glow: 0, tone: 0, exposure: 1, corners: 0.08 }
  /** What kind of evening it is. */
  air(mood: Mood) {
    const { glow, tone, exposure } = airOf(mood)
    Object.assign(this.grade, { glow, tone, exposure })
    this.weather.set(mood)
    this.dust.wet = this.weather.wet
    around(mood)
  }
  private wearing: Outfit = 'daily'
  private kind: Kind = 'plastic'
  /** What all of them wear, and what they play with. */
  dress(wear: Outfit, kind: Kind) {
    this.wearing = wear
    this.kind = kind
    for (const p of this.known.values()) {
      p.wear(wear)
      p.ball.use(kind)
    }
  }
  /** Everybody comes onto the field, and it begins. */
  begin(rules: Rules) {
    this.street?.drop()
    for (const p of PLAYERS) this.get(p.id)
    return (this.street = new Street({ ...{ scene: this.scene, sun: this.sun, front: this.front, dust: this.dust, keys: this.keys, crowd: this.ground.crowd }, players: this.known }, rules))
  }
  /** Everybody goes back to his place. */
  finish() {
    if (!this.street) return
    this.street.drop()
    this.street = null
    const o = this.player.object
    o.position.set(-CAMERA.round, 0, 0)
    this.heading = this.hand = this.pull = 0
    this.first = true
    this.player.play('stand')
    for (const p of PLAYERS) this.rest(p.id)
    for (const q of this.known.values()) q.object.userData.lens = q === this.player
  }
  private get(id: string) {
    let p = this.known.get(id)
    if (!p) {
      this.known.set(id, (p = new Player(id, 'stand', this.wearing).ahead(PLAYERS.findIndex((q) => q.id === id) * 1.7)))
      p.ball.use(this.kind)
    }
    return p
  }
  /** Another one comes onto the field, where the one before stood. */
  choose(id: string, move: Move = this.player?.move ?? 'stand') {
    const was = this.player
    if (was?.id === id) return
    const p = this.get(id)
    p.play(move)
    p.beside = null
    if (was) {
      p.object.position.copy(was.object.position)
      this.player = p
      this.rest(was.id)
    }
    this.player = p
    this.scene.add(p.object)
    // whoever measures what is shown means him
    for (const q of this.known.values()) q.object.userData.lens = q === p
    this.others(move)
  }
  /** Goes back to his place beside the round that the one in the middle runs. */
  private rest(id: string) {
    if (this.player.id === id) return
    const p = this.get(id)
    const [x, z, turn] = SPOTS[id]
    p.play('stand')
    p.lean = 0
    p.object.position.set(x, 0, z)
    p.object.rotation.y = turn
    p.object.userData.lens = false
    this.scene.add(p.object)
  }
  /** His own team is glad with him. */
  private others(move: Move) {
    const team = teamOf(this.player.id)
    for (const p of this.known.values()) if (p !== this.player) p.play(move === 'cheer' && teamOf(p.id) === team ? 'cheer' : 'stand')
  }
  play(move: Move) {
    this.player.play(move)
    this.others(move)
  }
  /** Somebody turns the camera, by so many radians. */
  turn(by: number) {
    this.hand += by
  }
  step(secs: number, camera: THREE.PerspectiveCamera) {
    if (this.street) {
      this.street.step(secs, camera)
      if (this.street.paused) return this.keys.next()
      this.ground.crowd.step(secs, this.street.match.ball, camera)
      this.weather.step(secs, this.street.match.ball)
      return this.keys.next()
    }
    this.ground.crowd.step(secs, this.player.object.position, camera)
    this.weather.step(secs, this.player.object.position)
    const { player: p, keys } = this,
      o = p.object
    this.turn((+keys.held('ArrowLeft', 'KeyA') - +keys.held('ArrowRight', 'KeyD')) * secs * 1.8)
    keys.next()
    // round and round the field, always to his left
    const round = p.pace / CAMERA.round
    this.heading += round * secs
    p.lean = Math.min(1, (p.pace * round) / 5)
    o.rotation.y = this.heading
    o.position.x += Math.sin(this.heading) * p.pace * secs
    o.position.z += Math.cos(this.heading) * p.pace * secs
    p.step(secs)
    for (const q of this.known.values()) if (q !== p) q.step(secs)
    this.steps()
    this.dust.step(secs)
    this.shoot(secs, camera)
    this.sun.follow(o.position)
  }
  private steps() {
    const { player: p } = this
    p.pose.feet.forEach((f, i) => {
      const now = f.y < 0.012
      if (now && !this.down[i] && (p.pace > 1.5 || p.move === 'cheer' || p.move === 'kick')) {
        const at = p.bone(i ? 'toesR' : 'toesL').getWorldPosition(this.spot)
        this.dust.puff(at.x, at.z, Math.min(1, p.pace / 6.5))
      }
      this.down[i] = now
    })
  }
  private spot = new THREE.Vector3()
  private shoot(secs: number, camera: THREE.PerspectiveCamera) {
    const { player: p, look } = this,
      o = p.object.position,
      lag = this.first ? 1e3 : CAMERA.lag,
      dt = this.first ? 1 : secs
    this.first = false
    // what somebody turned stays while he looks, and goes when something else is shown
    this.side = ease(this.side, SIDE[p.move], lag * 0.7, dt)
    this.pull = ease(this.pull, this.hand, 9, dt)
    const [side, under, close] = ROOM[this.page][camera.aspect > 1 ? 'wide' : 'high'],
      // the less high a window is, the less of it is left for him
      near = camera.aspect > 1 ? close : close * Math.max(0.68, Math.min(1, 1.45 - camera.aspect))
    this.covered = ease(this.covered, side, 5, dt)
    this.under = ease(this.under, under, 5, dt)
    const a = this.heading + this.side + this.pull,
      open = Math.tan((camera.fov * Math.PI) / 360),
      // a narrow window: further away, so there is room beside the card
      free = 1 - Math.abs(this.covered),
      far = (CAMERA.near * Math.max(1, 0.98 / (camera.aspect * free + (camera.aspect > 1 ? 0 : 0.35)))) / near,
      // he leans over the middle of what is free
      aside = open * camera.aspect * far * this.covered,
      down = open * far * this.under,
      ahead = p.move === 'kick' ? 0.45 : p.move === 'dribble' ? 0.15 : 0,
      x = o.x + Math.sin(this.heading) * ahead,
      z = o.z + Math.cos(this.heading) * ahead
    // it goes along without delay, and only up and down it is lazy
    look.set(x, ease(look.y, 0.77 + Math.max(0, p.pose.hips.y) * 0.4, 5, dt), z)
    const [right, back] = [
      [Math.cos(a), -Math.sin(a)],
      [Math.sin(a), Math.cos(a)],
    ]
    camera.position.set(look.x + back[0] * far + right[0] * aside, CAMERA.high + 0.12 - down, look.z + back[1] * far + right[1] * aside)
    camera.lookAt(look.x + right[0] * aside, look.y - 0.06 - down, look.z + right[1] * aside)
    // a little light from where one looks, so that a face never lies in the dark
    this.front.position.set(back[0], 0.7, back[1])
    this.front.target.position.set(0, 0, 0)
  }
  dispose() {
    this.keys.drop()
  }
}
