/** The world: an island, a robot that runs and jumps, and crystals to collect. It knows nothing about menus; it tells what happened through `on`. */
import { Keys, shadows, sky, Sun, type World } from 'backlot'
import * as THREE from 'three'
import { high, places } from './ground'
import { ease, Robot } from './robot'
import { cloud, Crystal, island, sea, stone, tree } from './things'
import { CAMERA, ISLAND, ROBOT } from './values'

/** From where the sun shines. */
const SUN = [6, 7, 5] as const
export type Told = { count: (now: number, all: number) => void }
const turnTo = (now: number, to: number, pace: number, secs: number) => {
  const by = ((((to - now + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
  return now + by * (1 - Math.exp(-pace * secs))
}
export class Game implements World {
  readonly scene = new THREE.Scene()
  readonly robot = new Robot()
  /** Without it the camera goes round by itself, behind a menu. */
  playing = false
  private keys = new Keys()
  private moving: { step(secs: number): void }[] = []
  private solid: { x: number; z: number; r: number }[] = []
  private crystals: Crystal[] = []
  private speed = new THREE.Vector3()
  private ground = true
  private around = 0
  private sun = new Sun({ from: SUN, strength: 3.1, around: 16 })
  private eye = new THREE.Vector3(0, 6, 14)
  private look = new THREE.Vector3(0, 1, 0)
  constructor(private on: Told = { count: () => {} }) {
    const { scene } = this,
      { dome, picture } = sky({
        ...{ top: ISLAND.sky, horizon: ISLAND.haze, ground: ISLAND.sea },
        sun: { from: SUN, size: 2 },
      })
    // smooth things show the sky, everything gets a little of its light
    scene.environment = picture
    scene.environmentIntensity = 0.45
    scene.fog = new THREE.Fog(ISLAND.haze, 40, 190)
    scene.add(dome, this.sun, new THREE.HemisphereLight('#e4f5ff', '#8f9a6a', 0.55))
    scene.add(shadows(island(), { cast: false }), shadows(this.robot.object))
    this.live(sea())
    this.plant()
    this.reset()
  }
  private live<T extends { object: THREE.Object3D; step(secs: number): void }>(t: T, x = 0, z = 0) {
    t.object.position.set(x, x || z ? high(x, z) : 0, z)
    this.scene.add(t.object)
    this.moving.push(t)
    return t
  }
  private plant() {
    for (const { x, z, r } of places(ISLAND.trees, 3, 2.6)) {
      shadows(this.live(tree(r), x, z).object)
      this.solid.push({ x, z, r: 0.45 })
    }
    const free = (x: number, z: number) => this.solid.every((s) => Math.hypot(s.x - x, s.z - z) > 1.2)
    for (const { x, z, r } of places(ISLAND.stones, 71, 1.4).filter((p) => free(p.x, p.z))) {
      const s = stone(r)
      s.position.set(x, high(x, z) + 0.12, z)
      this.scene.add(shadows(s))
      this.solid.push({ x, z, r: 0.55 })
    }
    for (const { x, z, r } of places(ISLAND.crystals * 3, 200, 2.2)
      .filter((p) => free(p.x, p.z))
      .slice(0, ISLAND.crystals))
      this.crystals.push(this.live(new Crystal(r), x, z))
    for (let i = 0; i < 7; i++) {
      const c = cloud(i / 7),
        a = (i / 7) * Math.PI * 2
      c.position.set(Math.sin(a) * 42, 11 + (i % 3) * 3, Math.cos(a) * 42)
      c.rotation.y = a
      c.scale.setScalar(1.6)
      this.scene.add(c)
    }
  }
  /** Everything back to where it was. */
  reset() {
    this.robot.object.position.set(0, high(0, 0), 0)
    this.robot.object.rotation.y = 0
    this.speed.set(0, 0, 0)
    this.crystals.forEach((c) => {
      const { x, z } = c.object.position,
        i = this.crystals.indexOf(c),
        fresh = new Crystal(i / this.crystals.length)
      this.scene.remove(c.object)
      this.moving.splice(this.moving.indexOf(c), 1)
      this.crystals[i] = this.live(fresh, x, z)
    })
    this.tell()
  }
  private tell = () => this.on.count(this.crystals.filter((c) => c.taken).length, this.crystals.length)

  step(secs: number, camera: THREE.PerspectiveCamera) {
    for (const m of this.moving) m.step(secs)
    this.walk(secs)
    this.collect()
    this.film(secs, camera)
    this.sun.follow(this.robot.object.position)
    this.keys.next()
  }
  private walk(secs: number) {
    const { x, y } = this.playing ? this.keys.way() : { x: 0, y: 0 },
      { speed, robot } = this,
      p = robot.object.position
    speed.x = ease(speed.x, x * ROBOT.speed, 10, secs)
    speed.z = ease(speed.z, -y * ROBOT.speed, 10, secs)
    p.x += speed.x * secs
    p.z += speed.z * secs
    this.keepOut(p)
    if (this.playing && this.ground && this.keys.hit('Space')) {
      speed.y = ROBOT.jump
      this.ground = false
    }
    const floor = high(p.x, p.z)
    if (this.ground) p.y = floor
    else {
      speed.y -= ROBOT.gravity * secs
      p.y += speed.y * secs
      if (p.y <= floor && speed.y < 0) {
        robot.land(-speed.y / 14)
        p.y = floor
        speed.y = 0
        this.ground = true
      }
    }
    if (x || y) robot.object.rotation.y = turnTo(robot.object.rotation.y, Math.atan2(x, -y), ROBOT.turn, secs)
    robot.step(secs, Math.hypot(speed.x, speed.z) / ROBOT.speed, this.ground ? null : speed.y)
  }
  /** Out of trees and stones, and not into the water. */
  private keepOut(p: THREE.Vector3) {
    for (const s of this.solid) {
      const [dx, dz] = [p.x - s.x, p.z - s.z],
        far = Math.hypot(dx, dz) || 1,
        room = s.r + 0.4
      if (far < room) {
        p.x = s.x + (dx / far) * room
        p.z = s.z + (dz / far) * room
      }
    }
    const far = Math.hypot(p.x, p.z),
      most = ISLAND.size * 0.88
    if (far > most) {
      p.x *= most / far
      p.z *= most / far
    }
  }
  private collect() {
    if (!this.playing) return
    const p = this.robot.object.position
    for (const c of this.crystals) {
      const q = c.object.position
      if (c.taken || Math.hypot(p.x - q.x, p.z - q.z) > 0.95 || Math.abs(p.y - q.y) > 1.8) continue
      c.take()
      this.tell()
    }
  }
  private film(secs: number, camera: THREE.PerspectiveCamera) {
    const p = this.robot.object.position
    this.around += secs * 0.12
    const [far, tall, a] = this.playing ? [CAMERA.far, CAMERA.high, 0] : [5.4, 2.3, this.around]
    this.eye.set(
      ease(this.eye.x, p.x + Math.sin(a) * far, CAMERA.lag, secs),
      ease(this.eye.y, Math.max(p.y, 0) + tall, CAMERA.lag, secs),
      ease(this.eye.z, p.z + Math.cos(a) * far, CAMERA.lag, secs),
    )
    this.look.set(
      ease(this.look.x, p.x, 8, secs),
      ease(this.look.y, p.y + 1, 5, secs),
      ease(this.look.z, p.z, 8, secs),
    )
    camera.position.copy(this.eye)
    camera.lookAt(this.look)
  }
  dispose() {
    this.keys.drop()
  }
}
