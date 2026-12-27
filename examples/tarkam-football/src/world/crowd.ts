/** The neighbours around the field, alive: they shift about, look after the ball, clap when it gets close, and are beside themselves after a goal.
    Everything they do lies ready in neighbours.ts; here it is only looked up, mixed and put in its place. */
import * as THREE from 'three'
import { type Clip, clips, type Does, FEW } from './neighbours'

const SIZE = FEW.length * 12,
  HEAD = FEW.indexOf('head')
class Someone {
  readonly mesh: THREE.SkinnedMesh
  readonly rows = new Float32Array(SIZE)
  private own = new Float32Array(SIZE)
  private all: Record<Does, Clip>
  private does: Does = 'calm'
  private was: Does = 'calm'
  private since = 9
  private t: number
  private turn = 0
  private place = new THREE.Matrix4()
  /** How long still until he does something else. */
  private wait = 0
  constructor(
    what: string,
    from: THREE.Mesh,
    readonly x: number,
    readonly z: number,
    private face: number,
    size: number,
    private nr: number,
  ) {
    this.all = clips(what)
    this.t = nr * 1.37
    const m = (this.mesh = new THREE.SkinnedMesh(from.geometry, from.material)),
      none = new THREE.Matrix4()
    m.bind(Object.assign(new THREE.Skeleton(FEW.map(() => new THREE.Bone()), FEW.map(() => none)), { rows: this.rows }), none)
    m.name = what
    m.frustumCulled = false
    m.receiveShadow = true
    this.place.makeRotationY(face).scale(new THREE.Vector3(size, size, size)).setPosition(x, 0, z)
  }
  /** `heat` = how much is going on, 0 to 1. `glad` = his village has scored, or the other one. */
  feels(secs: number, heat: number, joy: number, groan: number) {
    this.wait -= secs
    const mood = (this.nr * 0.37) % 1,
      want: Does = joy > 0.12 + 0.12 * mood ? (mood > 0.8 && joy < 0.6 ? 'clap' : 'cheer') : groan > 0.1 ? 'oh' : heat > 0.35 + 0.6 * mood ? 'clap' : 'calm'
    if (want === this.does || this.wait > 0) return
    this.was = this.does
    this.does = want
    this.since = 0
    this.wait = want === 'calm' ? 0.4 : 1 + mood
  }
  step(secs: number, ball: { x: number; z: number } | null, world: THREE.Matrix4, seen: boolean) {
    this.t += secs
    this.since += secs
    // the short way around, and no further than a neck can go
    const to = ball ? Math.max(-1.05, Math.min(1.05, bent(Math.atan2(ball.x - this.x, ball.z - this.z) - this.face))) : 0
    this.turn += (to - this.turn) * (1 - Math.exp(-3.2 * secs))
    if (!seen) return
    const { own, rows } = this,
      now = this.all[this.does],
      k = Math.min(1, this.since / 0.32)
    let i = this.at(now)
    look(own, now, i, 1)
    let neck = this.neck(now, i)
    if (k < 1) {
      const old = this.all[this.was],
        q = 1 - k * k * (3 - 2 * k)
      i = this.at(old)
      look(own, old, i, q)
      neck = this.neck(old, i)
    }
    this.nod(neck)
    // from where he was made to where he stands
    const e = M.multiplyMatrices(world, this.place).elements
    for (let o = 0; o < SIZE; o += 12) {
      for (let q = 0; q < 4; q++) {
        const [a, b, d] = [own[o + q], own[o + 4 + q], own[o + 8 + q]],
          far = q === 3 ? 1 : 0
        rows[o + q] = e[0] * a + e[4] * b + e[8] * d + e[12] * far
        rows[o + 4 + q] = e[1] * a + e[5] * b + e[9] * d + e[13] * far
        rows[o + 8 + q] = e[2] * a + e[6] * b + e[10] * d + e[14] * far
      }
    }
  }
  private at = (c: Clip) => (((this.t * (0.92 + 0.16 * ((this.nr * 0.61) % 1))) / c.secs) % 1) * c.many
  private neck = (c: Clip, at: number) => Math.floor(at) * 3
  /** His head goes after the ball. */
  private nod(from: number) {
    const { necks } = this.all[this.does],
      n = Math.min(from, necks.length - 3),
      [x, z] = [necks[n], necks[n + 2]],
      [s, c] = [Math.sin(this.turn * 0.8), Math.cos(this.turn * 0.8)],
      { own } = this,
      o = HEAD * 12
    for (let q = 0; q < 4; q++) {
      const last = q === 3 ? 1 : 0,
        [a, b] = [own[o + q] - x * last, own[o + 8 + q] - z * last]
      own[o + q] = c * a + s * b + x * last
      own[o + 8 + q] = -s * a + c * b + z * last
    }
  }
}
const M = new THREE.Matrix4(),
  bent = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
/** Reads a picture between two others into `out`. `share` = how much of it, over what is there already. */
function look(out: Float32Array, { rows, many }: Clip, at: number, share: number) {
  const i = Math.floor(at) % many,
    k = at - Math.floor(at),
    [a, b] = [i * SIZE, ((i + 1) % many) * SIZE]
  if (share >= 1) for (let j = 0; j < SIZE; j++) out[j] = rows[a + j] + (rows[b + j] - rows[a + j]) * k
  else for (let j = 0; j < SIZE; j++) out[j] += (rows[a + j] + (rows[b + j] - rows[a + j]) * k - out[j]) * share
}
export class Crowd {
  readonly object = new THREE.Group()
  /** How close it is, 0 to 1; how glad they are, and how sorry. They go by again. */
  heat = 0
  glad = 0
  groan = 0
  private who: Someone[] = []
  private turn = 0
  private seen = new THREE.Vector4()
  constructor() {
    this.object.name = 'neighbour'
  }
  put(what: string, from: THREE.Mesh, x: number, z: number, face: number, size: number) {
    const s = new Someone(what, from, x, z, face, size, this.who.length)
    this.who.push(s)
    this.object.add(s.mesh)
    this.object.updateWorldMatrix(true, false)
    s.step(0, null, this.object.matrixWorld, true)
  }
  step(secs: number, ball: { x: number; z: number } | null = null, camera?: THREE.Camera) {
    this.glad = Math.max(0, this.glad - secs * 0.2)
    this.groan = Math.max(0, this.groan - secs * 0.45)
    this.heat = Math.max(0, this.heat - secs * 0.6)
    this.turn++
    const { seen } = this,
      calm = this.glad + this.groan + this.heat < 0.05
    if (camera) VIEW.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.who.forEach((s, i) => {
      s.feels(secs, this.heat, this.glad, this.groan)
      if (camera) seen.set(s.x, 0.8, s.z, 1).applyMatrix4(VIEW)
      const there = !camera || (seen.w > -1 && Math.abs(seen.x) < seen.w * 1.15 + 1.4)
      s.mesh.visible = there
      // as long as they only stand about, every second picture is enough
      s.step(secs, ball, this.object.matrixWorld, there && (!calm || (i + this.turn) % 2 === 0))
    })
  }
}
const VIEW = new THREE.Matrix4()
