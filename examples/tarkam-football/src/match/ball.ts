/** The ball as the world moves it: rolling, flying, jumping off tyres and posts. Metres and seconds, nothing of three.js. */
import type { Kind } from '../world/ball'
import values from '../values.json'
import { deep } from './wet'

export const ROUND = 0.115
/** Half the field, and half a goal: its width, height, and how far the net goes back. Tyres stand all around, a little outside the lines. */
export const PITCH = { x: 9, z: 11.5, goal: 1.75, high: 1.95, deep: 0.85, wallX: 10.02, wallZ: 12.22, wall: 0.36 } as const
const FALL = 9.8,
  clamp = (x: number, most: number) => Math.max(-most, Math.min(most, x))
/** What happened to it in this step. */
export type Hit = 'ground' | 'tyre' | 'post' | 'net' | 'goal' | 'out' | null

export class Flight {
  x = 0
  y = ROUND
  z = 0
  vx = 0
  vy = 0
  vz = 0
  /** Turns around itself, and so flies in a curve: positive = to the left of where it goes. */
  curl = 0
  /** Somebody threw it from outside: the tyres do not count until it is in. */
  coming = false
  /** It lies in the net. */
  inside = false
  /** It has rained, and water stands on the field: it stops a ball that rolls, and one that falls hardly jumps. */
  wet = false
  private t = 0
  constructor(public kind: Kind = 'plastic') {}
  get speed() {
    return Math.hypot(this.vx, this.vz)
  }
  put(x: number, z: number, y = ROUND) {
    Object.assign(this, { x, y, z, vx: 0, vy: 0, vz: 0, curl: 0, inside: false, coming: false })
  }
  step(secs: number): Hit {
    const b = values.ball[this.kind],
      fast = Math.hypot(this.vx, this.vy, this.vz),
      flat = this.speed,
      onGround = this.y <= ROUND + 0.004 && Math.abs(this.vy) < 0.5
    const water = this.wet && this.y < ROUND + 0.05 ? deep(this.x, this.z) : 0
    let hit: Hit = null
    this.t += secs
    // air holds it back, the ground as well
    const less = Math.max(0, 1 - b.drag * fast * secs) * (onGround && flat > 0 ? Math.max(0, 1 - (b.roll * (1 + (this.wet ? 0.25 : 0) + 6 * water) * secs) / flat) : 1)
    this.vx *= less
    this.vz *= less
    this.vy *= Math.max(0, 1 - b.drag * fast * secs)
    if (flat > 0.5) {
      // a light ball never flies quite straight, least of all a hard one
      const side = this.curl * flat * 0.16 + (onGround ? 0 : b.wobble * Math.min(1, flat / 11) ** 2 * Math.sin(this.t * 9.3) * Math.sin(this.t * 4.1 + 1)),
        [ux, uz] = [this.vx / flat, this.vz / flat]
      this.vx += uz * side * secs
      this.vz -= ux * side * secs
      this.curl *= Math.exp(-(onGround ? 2.5 : 0.7) * secs)
    }
    const [wx, wz] = [this.x, this.z]
    this.x += this.vx * secs
    this.z += this.vz * secs
    if (onGround) {
      this.y = ROUND
      this.vy = 0
    } else {
      this.vy -= FALL * secs
      this.y += this.vy * secs
      if (this.y < ROUND) {
        this.y = ROUND
        hit = this.vy < -1 ? 'ground' : null
        this.vy = this.vy < -0.9 ? -this.vy * b.bounce * (1 - (this.wet ? 0.12 : 0) - 0.5 * water) : 0
        this.vx *= 0.9
        this.vz *= 0.9
      }
    }
    return this.around(wx, wz, b.bounce) ?? hit
  }
  /** Goals, tyres, and the way out. */
  private around(wx: number, wz: number, bounce: number): Hit {
    const { x: X, z: Z, goal, high, deep, wallX, wallZ, wall } = PITCH,
      end = Math.sign(this.z) || 1,
      far = this.z * end
    if (this.inside) {
      // the net gives way, and holds it
      const back = Z + deep - 0.12
      if (far > back) {
        this.z = back * end
        this.vz *= -0.12
        this.vx *= 0.3
      }
      if (far < Z + 0.16) {
        this.z = (Z + 0.16) * end
        this.vz = Math.abs(this.vz) * 0.1 * end
      }
      if (Math.abs(this.x) > goal - 0.14) {
        this.x = Math.sign(this.x) * (goal - 0.14)
        this.vx *= -0.15
      }
      this.y = Math.min(this.y, high - 0.15 - Math.max(0, far - Z) * 0.8)
      return null
    }
    if (wz * end <= Z && far > Z) {
      const k = (Z - wz * end) / (far - wz * end || 1),
        cx = wx + (this.x - wx) * k,
        side = Math.abs(cx) - goal,
        post = Math.abs(side) < 0.15 && this.y < high + 0.1,
        bar = Math.abs(this.y - high) < 0.13 && side < 0.1
      if (post || bar) {
        this.z = (Z - 0.02) * end
        this.vz *= -bounce
        if (post) this.vx += Math.sign(cx) * Math.sign(side) * 1.6
        else this.vy = Math.sign(this.y - high) * 1.6
        return 'post'
      }
      if (side < 0 && this.y < high) {
        this.inside = true
        this.vx *= 0.5
        this.vz *= 0.55
        return 'goal'
      }
    } else if (far > Z && far < Z + deep && Math.abs(this.x) < goal + ROUND && this.y < high) {
      // from outside against the net
      if (Math.abs(wx) >= goal + ROUND) {
        this.x = Math.sign(wx) * (goal + ROUND)
        this.vx *= -0.25
        return 'net'
      }
      if (this.y > high - 0.35 && wz * end < Z + deep) {
        // on top of the net: it rolls down behind
        this.y = high
        this.vy = Math.abs(this.vy) * 0.2
        this.vz = Math.max(1.2, Math.abs(this.vz) * 0.6) * end
        return 'net'
      }
      this.z = (Z + deep) * end
      this.vz = Math.abs(this.vz) * 0.25 * end
    }
    const [ox, oz] = [Math.abs(this.x) > wallX, Math.abs(this.z) > wallZ]
    if (!ox && !oz) this.coming = false
    else if (Math.abs(wx) > wallX || Math.abs(wz) > wallZ) {
      // it is over the tyres already: among the people it soon lies still
      const [mx, mz] = [wallX + 1.5, wallZ + 1.5]
      if (Math.abs(this.x) > mx || Math.abs(this.z) > mz) {
        this.x = clamp(this.x, mx)
        this.z = clamp(this.z, mz)
        this.vx *= -0.2
        this.vz *= -0.2
      }
      return null
    }
    else if (this.coming && this.y < wall) {
      this.x = clamp(this.x, wallX)
      this.z = clamp(this.z, wallZ)
      this.coming = false
    }
    else if (!this.coming) {
      if (this.y > wall) return 'out'
      // rubber throws it back
      if (ox) {
        this.x = Math.sign(this.x) * wallX
        this.vx *= -Math.min(0.85, bounce + 0.12)
      }
      if (oz) {
        this.z = end * wallZ
        this.vz *= -Math.min(0.85, bounce + 0.12)
      }
      return 'tyre'
    }
    void X
    return null
  }
}
/** How fast it has to leave to roll so far and still have `rest` when it arrives. */
export function speedFor(far: number, rest: number, kind: Kind) {
  const b = values.ball[kind],
    n = 16,
    d = far / n
  let v = rest
  for (let i = 0; i < n; i++) v += ((b.roll + b.drag * v * v) / Math.max(1, v)) * d
  return v
}
