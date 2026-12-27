/** What kind of evening it is: dry and golden, after the rain, in the middle of it, or when the call to prayer is near and the lamps go on. It turns the
    lights and the ground, and brings rain, puddles and lamps. */
import { mirror, sky } from 'backlot'
import * as THREE from 'three'
import { PUDDLES, shore } from '../match/wet'
import values from '../values.json'
import { FROM } from './layout'
import { dice, LIGHT } from './values'

/** Every kind, with its name on a button. */
export const MOODS = [
  ['afternoon', 'Afternoon'],
  ['puddles', 'After rain'],
  ['rain', 'Rain'],
  ['dusk', 'Dusk'],
] as const
export type Mood = (typeof MOODS)[number][0]
export type Air = typeof LIGHT & (typeof values.weather)[Mood]
/** The light of an evening: that of a dry one, with whatever is different. */
export const airOf = (m: Mood) => ({ ...LIGHT, ...values.weather[m] }) as Air

/** What the weather may change. The ground comes later: it is read from a file. */
export type Site = {
  scene?: THREE.Scene
  sun?: THREE.DirectionalLight
  front?: THREE.DirectionalLight
  round?: THREE.HemisphereLight
  ground: { earth?: THREE.Mesh; shadows?: THREE.Mesh }
}
const HIGH = 9,
  WIDE = 15,
  RINGS = 46
/** Streaks in a box that comes again above itself: the whole of it only has to be moved. */
function streaks(many: number, long: number, seed: number) {
  const at: number[] = []
  for (let i = 0; i < many; i++) {
    const [x, y, z] = [(dice(seed + i) - 0.5) * 2 * WIDE, dice(seed + i + 0.3) * HIGH, (dice(seed + i + 0.6) - 0.5) * 2 * WIDE]
    for (const up of [0, HIGH]) at.push(x, y + up, z, x + long * 0.1, y + up + long, z + long * 0.05)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  return g
}
/** All puddles as one flat thing, because each mirror draws the world once more. `more` = further than the water, for the mud around it. */
function pools(more: number, y: number) {
  const at: number[] = [],
    SIDES = 40
  for (const [x, z, r, seed] of PUDDLES)
    for (let i = 0; i < SIDES; i++) {
      const p = (n: number) => {
        const a = (n / SIDES) * Math.PI * 2,
          far = shore(r, seed, a) + more * shore(1.2, seed + 5, a)
        return [x + Math.cos(a) * far, y, z + (Math.sin(a) * far) / 0.8]
      }
      at.push(x, y, z, ...p(i + 1), ...p(i))
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}
const joined = (l: THREE.BufferGeometry[]) => {
  const g = new THREE.BufferGeometry()
  for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(l.flatMap((q) => [...q.attributes[n].array]), 3))
  return g
}
/** Bulbs on a wire along the side one looks at, as people hang them up for a match. */
const WIRE = { x: -10.9, high: 3.1, from: -11.4, to: 11.4, many: 15 }
function lamps() {
  const object = new THREE.Group(),
    at: number[] = [],
    { x, high, from, to, many } = WIRE,
    spots: THREE.Vector3[] = [],
    hang = (k: number) => {
      const t = (k * 3) % 1
      return high - 0.95 * 4 * t * (1 - t) * 0.42
    }
  for (let i = 0; i < many; i++) {
    const k = (i + 0.5) / many
    spots.push(new THREE.Vector3(x, hang(k) - 0.13, from + (to - from) * k))
  }
  for (let i = 0; i < 48; i++) for (const k of [i / 48, (i + 1) / 48]) at.push(x, k === 1 ? high : hang(k), from + (to - from) * k)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff0b8', toneMapped: false }), many),
    posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.05, high + 0.1, 7), new THREE.MeshStandardMaterial({ color: '#8d6c3e', roughness: 0.8 }), 4),
    m = new THREE.Matrix4()
  spots.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)))
  for (let i = 0; i < 4; i++) posts.setMatrixAt(i, m.makeTranslation(x, (high + 0.1) / 2, from + ((to - from) * i) / 3))
  object.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2c2430' })), bulbs, posts)
  // a few of them stand for all: every light costs
  for (const [u, z, power] of [[x + 2.4, -7.6, 34], [x + 2.4, 0, 34], [x + 2.4, 7.6, 34], [8.6, -6, 24], [8.6, 6, 24]]) {
    const l = new THREE.PointLight('#ffb867', power, 15, 1.5)
    l.position.set(u, 3, z)
    object.add(l)
  }
  const shop = new THREE.PointLight('#ffc070', 22, 9, 1.7)
  shop.position.set(-8, 2.1, -13.4)
  object.add(shop)
  return object
}
const TOP = new THREE.Color()

export class Weather {
  readonly object = new THREE.Group()
  mood: Mood = 'afternoon'
  private rain = new THREE.Group()
  private falls: { o: THREE.LineSegments; pace: number }[]
  private rings: THREE.InstancedMesh
  private ages = Float32Array.from({ length: RINGS }, (_, i) => i / RINGS)
  private spots = Array.from({ length: RINGS }, () => ({ x: 0, z: 0 }))
  private water: THREE.Mesh
  private mud: THREE.Mesh
  private lights = lamps()
  private skies = new Map<Mood, ReturnType<typeof sky>>()
  private dressed: THREE.Mesh | null = null
  private t = 0
  private flash = 0
  private next = 9
  private n = 0
  /** It has thundered: for whoever makes the sound. */
  thunder = () => {}
  constructor(private site: Site) {
    const thin = (opacity: number) => new THREE.LineBasicMaterial({ color: '#dbe6f2', transparent: true, opacity, depthWrite: false })
    this.falls = ([[900, 0.5, 11.5, 0.5], [700, 0.34, 9.4, 0.34]] as const).map(([many, long, pace, faint], i) => ({ o: new THREE.LineSegments(streaks(many, long, 7 + i * 1000), thin(faint)), pace }))
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e6eef6', transparent: true, opacity: 0.4, depthWrite: false }), RINGS)
    this.rain.add(...this.falls.map((f) => f.o), this.rings)
    // the earth gets darker towards the water, in three steps
    const mud = new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: 0.45, transparent: true, opacity: 0.26, depthWrite: false })
    this.mud = new THREE.Mesh(joined([0.5, 0.28, 0.1].map((more, i) => pools(more, 0.0035 + i * 0.001))), mud)
    this.water = mirror(new THREE.Mesh(pools(0, 0.0065), new THREE.MeshStandardMaterial({ color: '#6b4c36', roughness: 0.06 })), {
      ...{ strength: 0.54, ripple: 0.12, size: 0.5 },
      // the small things nobody would find in it
      without: (o) => LEFT.has(o.name) || o.name.startsWith('neighbour-') || o.userData.brief === true || (o as THREE.LineSegments).isLineSegments,
    })
    this.water.name = 'water'
    this.mud.renderOrder = 1
    this.water.renderOrder = 2
    this.object.add(this.rain, this.mud, this.water, this.lights)
    this.object.traverse((o) => {
      o.frustumCulled = false
      o.userData.lens = false
    })
    this.set('afternoon')
  }
  get wet() {
    return this.mood !== 'afternoon'
  }
  set(mood: Mood) {
    this.mood = mood
    const { scene, sun, front, round } = this.site,
      a = airOf(mood)
    this.rain.visible = mood === 'rain'
    this.water.visible = this.mud.visible = this.wet
    this.lights.visible = mood === 'dusk'
    ;(this.water.userData.mirror as { ripple: number }).ripple = mood === 'rain' ? 0.55 : 0.1
    this.dressed = null
    this.dress()
    if (sun) {
      sun.color.set(a.sun)
      sun.intensity = a.sunPower
    }
    if (front) {
      front.color.set(a.air)
      front.intensity = a.front
    }
    if (round) {
      round.color.set(a.air)
      round.groundColor.set(a.ground)
      round.intensity = a.airPower
    }
    if (!scene) return
    let s = this.skies.get(mood)
    if (!s) {
      s = sky({ top: a.sky, horizon: a.haze, ground: a.ground, sun: { from: FROM, color: a.disc, size: a.size } })
      this.skies.set(mood, s)
      scene.add(s.dome)
    }
    for (const [m, q] of this.skies) q.dome.visible = m === mood
    scene.environment = s.picture
    scene.environmentIntensity = a.around
    scene.fog = new THREE.Fog(TOP.set(a.haze).getHex(), a.near, a.far)
  }
  /** The ground gets dark and shines when it is wet, and without a sun nothing throws a shadow. */
  private dress() {
    const { earth, shadows } = this.site.ground
    if (!earth || this.dressed === earth) return
    this.dressed = earth
    const a = airOf(this.mood),
      m = earth.material as THREE.MeshStandardMaterial
    m.color.set(a.soil)
    m.roughness = a.dull
    if (shadows) (shadows.material as THREE.MeshBasicMaterial).opacity = a.shade
  }
  step(secs: number, around: { x: number; z: number } = MIDDLE) {
    this.t += secs
    this.dress()
    if (this.mood !== 'rain') return
    this.falls.forEach(({ o, pace }, i) => o.position.set(around.x + (i ? 1.3 : 0), -((this.t * pace) % HIGH), around.z))
    // drops that hit the ground: each ring opens and is gone. A third of them in every picture is enough
    for (let i = this.n++ % 3; i < RINGS; i += 3) {
      this.ages[i] += secs * 3 * 2.6
      const p = this.spots[i]
      if (this.ages[i] >= 1) {
        this.ages[i] %= 1
        p.x = around.x + (Math.random() - 0.5) * 17
        p.z = around.z + (Math.random() - 0.5) * 21
      }
      const k = this.ages[i],
        r = 0.02 + 0.11 * k
      this.rings.setMatrixAt(i, M.makeScale(r, 1, r).setPosition(p.x, 0.012, p.z))
    }
    this.rings.instanceMatrix.needsUpdate = true
    this.next -= secs
    if (this.next < 0) {
      this.next = 14 + 12 * Math.random()
      this.flash = 1
      this.thunder()
    }
    const { scene } = this.site
    if (this.flash > 0 && scene) {
      this.flash = Math.max(0, this.flash - secs * 2.6)
      const a = airOf('rain')
      scene.environmentIntensity = a.around + 0.9 * this.flash * (0.5 + 0.5 * Math.sin(this.t * 47))
    }
  }
}
const M = new THREE.Matrix4(),
  MIDDLE = { x: 0, z: 0 },
  LEFT = new Set(['tuft', 'chicken', 'fence', 'tyre-red', 'tyre-white', 'tyre-blue', 'tyre-yellow', 'junk', 'bench', 'laundry', 'bike-red', 'bike-blue', 'cart'])
