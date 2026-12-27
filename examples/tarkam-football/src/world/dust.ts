/** Dust that a foot throws up when it comes down on dry earth. A few small clouds, used again and again. */
import * as THREE from 'three'
import { dice, FIELD } from './values'

const MANY = 60,
  LIFE = 0.55,
  DROPS = 90
export class Dust {
  readonly object = new THREE.Group()
  private dust: THREE.InstancedMesh
  private water: THREE.InstancedMesh
  private all = Array.from({ length: MANY }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), t: LIFE, size: 0 }))
  private next = 0
  /** The earth is wet: nothing rises from it but drops. */
  wet = false
  private m = new THREE.Matrix4()
  constructor() {
    const o = (this.dust = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: FIELD.worn, roughness: 1, transparent: true, opacity: 0.2, depthWrite: false }),
      MANY,
    ))
    this.water = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#c9b49c', roughness: 0.2, transparent: true, opacity: 0.8 }), DROPS)
    for (let i = 0; i < DROPS; i++) this.water.setMatrixAt(i, this.m.makeScale(1e-4, 1e-4, 1e-4))
    for (const w of [o, this.water]) {
      w.frustumCulled = false
      w.userData.brief = true
    }
    this.object.add(o, this.water)
    this.step(0)
  }
  /** `hard` = 0 to 1. */
  puff(x: number, z: number, hard: number) {
    if (this.wet) return this.splash(x, z, hard * 0.35)
    for (let i = 0; i < 5; i++) {
      const p = this.all[this.next],
        a = this.next * 2.4
      this.next = (this.next + 1) % MANY
      p.at.set(x + Math.cos(a) * 0.05, 0.015, z + Math.sin(a) * 0.05)
      p.way.set(Math.cos(a) * 0.35, 0.12 + (0.1 + 0.2 * hard) * dice(this.next), Math.sin(a) * 0.35)
      p.t = 0
      p.size = (0.016 + 0.022 * hard) * (0.6 + 0.8 * dice(this.next + 0.5))
    }
  }
  private drops = Array.from({ length: DROPS }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), t: LIFE, size: 0 }))
  private last = 0
  /** Water and mud fly up and come down again. */
  splash(x: number, z: number, hard: number) {
    for (let i = Math.round(2 + 9 * hard); i > 0; i--) {
      const p = this.drops[this.last],
        a = this.last * 2.4,
        r = dice(this.last + x)
      this.last = (this.last + 1) % DROPS
      p.at.set(x + Math.cos(a) * 0.05, 0.02, z + Math.sin(a) * 0.05)
      p.way.set(Math.cos(a) * (0.4 + 1.1 * hard * r), 0.8 + 1.7 * hard * (0.5 + r), Math.sin(a) * (0.4 + 1.1 * hard * r))
      p.t = 0
      p.size = 0.009 + 0.013 * r
    }
  }
  step(secs: number) {
    let any = false
    this.drops.forEach((p, i) => {
      if (p.t >= LIFE) return
      any = true
      p.t = p.at.y < 0 ? LIFE : Math.min(LIFE, p.t + secs)
      p.way.y -= 9 * secs
      p.at.addScaledVector(p.way, secs)
      const s = p.t >= LIFE ? 1e-4 : p.size
      this.water.setMatrixAt(i, this.m.makeScale(s, s * 1.3, s).setPosition(p.at))
    })
    if (any) this.water.instanceMatrix.needsUpdate = true
    this.all.forEach((p, i) => {
      p.t = Math.min(LIFE, p.t + secs)
      p.at.addScaledVector(p.way, secs * (1 - p.t / LIFE))
      // grows at once, and goes slowly
      const k = p.t / LIFE,
        s = p.size * Math.min(1, k * 6) * (1 - k * k) * (1 + k)
      this.m.makeScale(Math.max(1e-4, s), Math.max(1e-4, s * 0.8), Math.max(1e-4, s)).setPosition(p.at)
      this.dust.setMatrixAt(i, this.m)
    })
    this.dust.instanceMatrix.needsUpdate = true
  }
}
