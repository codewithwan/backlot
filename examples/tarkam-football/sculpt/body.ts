/** Everything below the chin: shirt, shorts, arms with hands, legs with feet or boots, and the things he carries. Arms and legs are made spread, by
    `SPREAD`: each limb is written as if it hung straight down from nothing. */
import { type Player, TEAMS } from '../src/players'
import { type Bone, nr, type Sizes, SPREAD } from '../src/world/body/bones'
import type { Look } from '../src/world/looks'
import { ball, box, both, clamp, cut, dice, egg, type Field, grow, lerp, melt, noise, pill, smin, soft, string, twin, type V3 } from './field'
import type { Clay } from './head'
import { word } from './letters'
import { hex, mixed, type Paints } from './paints'
import type { Colour } from './skin'

type Held = [Bone, number][]
/** From the world into a limb that hangs straight down from its joint, always as if it were the left one. */
function limb([jx, jy, jz]: V3, by: number) {
  const [c, s] = [Math.cos(by), Math.sin(by)]
  return {
    to: (x: number, y: number, z: number): [number, number, number] => {
      const [u, v] = [Math.abs(x) - jx, y - jy]
      return [c * u + s * v, -s * u + c * v, z - jz]
    },
    from: ([u, v, w]: V3): V3 => [jx + c * u - s * v, jy + s * u + c * v, jz + w],
    field: (f: Field): Field => (x, y, z) => {
      const [u, v] = [Math.abs(x) - jx, y - jy]
      return f(c * u + s * v, -s * u + c * v, z - jz)
    },
  }
}
type Row = readonly [y: number, rx: number, rz: number, cz?: number, n?: number]
/** A body through rings, one above the other, soft between them. The lowest row comes first. */
function loft(rows: readonly Row[]): Field {
  const n = rows.length - 1,
    val = (i: number, k: 1 | 2 | 3 | 4) => rows[i][k] ?? (k === 4 ? 2.4 : 0),
    lean = (i: number, k: 1 | 2 | 3 | 4) => (i <= 0 || i >= n ? 0 : (val(i + 1, k) - val(i - 1, k)) / (rows[i + 1][0] - rows[i - 1][0]))
  return (x, y, z) => {
    const q = clamp(y, rows[0][0], rows[n][0])
    let i = 0
    while (i < n - 1 && rows[i + 1][0] < q) i++
    const long = rows[i + 1][0] - rows[i][0],
      t = (q - rows[i][0]) / long,
      of = (k: 1 | 2 | 3 | 4) =>
        val(i, k) * (2 * t ** 3 - 3 * t * t + 1) + lean(i, k) * long * (t ** 3 - 2 * t * t + t) + val(i + 1, k) * (3 * t * t - 2 * t ** 3) + lean(i + 1, k) * long * (t ** 3 - t * t),
      [rx, rz, cz, p] = [of(1), of(2), of(3), of(4)],
      k = ((Math.abs(x) / rx) ** p + (Math.abs(z - cz) / rz) ** p) ** (1 / p),
      side = (k - 1) * Math.min(rx, rz),
      end = Math.abs(y - q)
    return end ? Math.hypot(Math.max(0, side), end) + Math.min(0, side) * 0 : Math.max(side, Math.max(rows[0][0] - y, y - rows[n][0]))
  }
}
/** A soft ridge that a cloth throws between two places. */
const pleat = (a: V3, b: V3, wide: number, high: number) => {
  const f = pill(a, b, wide * 0.3, wide * 0.6)
  return (x: number, y: number, z: number) => {
    const d = f(x, y, z)
    return d > wide * 2 ? 0 : high * Math.exp(-((Math.max(0, d) / wide) ** 2) * 2)
  }
}
/** Cloth is never quite smooth. */
const weave = (x: number, y: number, z: number, k = 1) => 0.0009 * k * noise(x * 26, y * 20, z * 26)

/** Clothes without a team: nothing is written on them. */
export type Plain = 'plain' | 'stripes' | 'check'
export function bodyParts(p: Player, l: Look, z: Sizes, c: Paints, plain?: Plain, { cut: cutOff = false, text = '' } = {}): Clay[] {
  const { s, at } = z,
    arm = limb(at.armL, SPREAD.arm),
    leg = limb(at.thighL, SPREAD.leg),
    skin = hex(l.skin),
    palm = mixed(skin, [0.95, 0.68, 0.55], 0.4),
    knuckle = mixed(skin, hex('#6a2b1e'), 0.35),
    dirt = hex('#a9764c'),
    m = l.limb,
    m2 = 0.5 + 0.5 * m,
    /** Muscles: a child has none. */ strong = l.kid ? 0 : 1,
    seed = p.seed * 7.3,
    keeper = p.position === 'keeper',
    has = (e: Look['extras'][number]) => l.extras.includes(e),
    out: Clay[] = [],
    { hips, spine, chest, armL } = at,
    /** Where the shoulders end: above the joint the arm turns around. */ top = armL[1] + 0.036 * s,
    w = l.wide,
    b = l.belly,
    loose = l.loose,
    // -------- the shirt
    hem = hips[1] - (0.052 + 0.05 * loose) * s,
    fat = (y: number) => 1 + 0,
    X = (k: number) => k * s * w,
    Z = (k: number) => k * s * (0.6 + 0.4 * w)
  void fat
  const give = 0.012 * loose * s,
    torso = loft([
      [hem, X(0.172) + give * 1.6 + 0.022 * b * s, Z(0.14) + give + 0.03 * b * s, (0.004 + 0.02 * b) * s, 2.5],
      [hips[1] + 0.03 * s, X(0.166) + give * 1.4 + 0.034 * b * s, Z(0.134) + give + 0.055 * b * s, (0.004 + 0.042 * b) * s, 2.4],
      [spine[1] + 0.04 * s, X(0.15) + give + 0.036 * b * s, Z(0.116) + give + 0.062 * b * s, (0.004 + 0.044 * b) * s, 2.35],
      [chest[1] - 0.01 * s, X(0.163) + give * 0.7 + 0.014 * b * s, Z(0.12) + give * 0.5 + 0.026 * b * s, (0.004 + 0.016 * b) * s, 2.35],
      [top - 0.09 * s, X(0.182), Z(0.124), 0.002 * s, 2.4],
      [top - 0.012 * s, X(0.166), Z(0.1), -0.006 * s, 2.3],
      [top + 0.038 * s, X(0.118), Z(0.08), -0.014 * s, 2.1],
      [top + 0.078 * s, 0.074 * s, 0.068 * s, -0.018 * s, 2],
    ]),
    pecs = twin(egg([0.075 * s * w, top - 0.075 * s, 0.06 * s], [0.085 * s * w, 0.06 * s, 0.055 * s * m2])),
    blades = twin(egg([0.08 * s * w, top - 0.08 * s, -0.062 * s], [0.07 * s * w, 0.085 * s, 0.045 * s])),
    sleeveLong = keeper ? z.arm + z.fore - 0.035 * s : (cutOff ? 0.052 : 0.145 + 0.025 * loose) * s,
    sleeve = keeper
      ? arm.field(string([[0, -0.012 * s, 0, 0.056 * s * m2], [0, -0.1 * s, 0, 0.059 * s * m2], [0.004 * s, -0.25 * s, 0, 0.049 * s * m2], [0, -0.33 * s, 0, 0.046 * s * m2], [0, -sleeveLong, 0, 0.033 * s * m2]], 4, 0.016 * s))
      : arm.field(
          loft([
            [-sleeveLong, (0.069 + 0.016 * loose) * s * m2, (0.073 + 0.016 * loose) * s * m2, 0, 2.1],
            [cutOff ? -0.035 * s : -0.08 * s, (0.063 + 0.008 * loose) * s * m2, (0.067 + 0.008 * loose) * s * m2, 0, 2.1],
            [-0.01 * s, 0.054 * s * m2, 0.062 * s * m2, 0, 2],
            [0.022 * s, 0.03 * s * m2, 0.042 * s * m2, 0, 2],
          ]),
        ),
    // folds: from the armpits to the belly, across the waist, and in the sleeves
    pleats = Array.from({ length: 13 }, (_, i) => {
      const q = (n: number) => dice(seed + i * 9.1 + n),
        side = i % 2 ? 1 : -1,
        back = i % 5 === 4 ? -1 : 1
      if (i < 5) {
        const y = top - (0.1 + 0.035 * i) * s
        return pleat([side * X(0.165), y, back * 0.05 * s], [side * X(0.03 + 0.06 * q(1)), y - (0.09 + 0.08 * q(2)) * s, back * 0.125 * s], 0.021 * s, 0.0042 * s)
      }
      if (i < 10) {
        const y = hips[1] + (0.02 + 0.17 * q(3)) * s,
          x = (q(4) - 0.5) * 0.18 * s
        return pleat([x - 0.07 * s, y - 0.012 * s, back * 0.12 * s], [x + (0.05 + 0.05 * q(5)) * s, y + (0.03 * q(6) - 0.005) * s, back * 0.13 * s], 0.021 * s, (0.0032 + 0.002 * loose) * s)
      }
      return pleat([side * X(0.12), hem + 0.02 * s, back * 0.1 * s], [side * X(0.13 + 0.02 * q(1)), hem + 0.17 * s, back * 0.09 * s], 0.022 * s, 0.005 * s * (0.5 + loose))
    }),
    folds: Field = (x, y, w1) => {
      let d = 0
      for (const f of pleats) d += f(x, y, w1)
      const low = soft(y, top - 0.12 * s, hem),
        a = Math.atan2(x, w1),
        [u, v, r] = arm.to(x, y, w1)
      d += low * (0.0045 + 0.0055 * loose) * s * Math.sin(a * 6 + 2 * noise(x * 7, y * 5, w1 * 7 + seed)) * soft(y, hem + 0.2 * s, hem)
      // the sleeve
      if (v < 0 && Math.hypot(u, r) < 0.11 * s) d += soft(v, 0, -0.07 * s) * 0.0045 * s * Math.sin(v * (keeper ? 95 : 70) / s + 2.4 * Math.atan2(u, r) + seed) * (keeper ? 0.8 : 0.7)
      return 0.55 * d + 0.001 * s * noise(x * 12, y * 8, w1 * 12)
    },
    whole = melt(0.05 * s, strong ? melt(0.05 * s, torso, pecs, blades) : torso, sleeve),
    neckHole = melt(0.02 * s, egg([0, top + 0.1 * s, 0.024 * s], [0.078 * s, 0.05 * s, 0.086 * s], [0.5, 0, 0]), pill([0, top + 0.02 * s, -0.01 * s], [0, top + 0.2 * s, -0.02 * s], 0.062 * s)),
    under = loft([
      [hem - 0.05 * s, X(0.16) + give * 1.6 + 0.022 * b * s, Z(0.12) + give + 0.03 * b * s, (0.004 + 0.02 * b) * s, 2.5],
      [hem + 0.01 * s, X(0.16) + give * 1.6 + 0.022 * b * s, Z(0.12) + give + 0.03 * b * s, (0.004 + 0.02 * b) * s, 2.5],
      [hem + 0.05 * s, X(0.13), Z(0.095), 0.004 * s, 2.4],
    ]),
    cuff: Field = keeper ? () => 9 : arm.field(egg([0, -sleeveLong - 0.002 * s, 0], [(0.057 + 0.016 * loose) * s * m2, 0.045 * s, (0.061 + 0.016 * loose) * s * m2])),
    /** Along the line where the hole for the neck meets the shirt. */
    collar: Field = (x, y, w1) => (y < top - 0.08 * s ? 0.05 : Math.hypot(neckHole(x, y, w1) * 0.75, whole(x, y, w1)) - 0.0105 * s),
    shirtCore: Field = (x, y, w1) => {
      const d = whole(x, y, w1)
      // folds only matter where the cloth is
      return Math.abs(d) > 0.03 * s ? d - 0.008 * s * Math.sign(d) : d - folds(x, y, w1)
    },
    shirt: Field = (x, y, w1) => {
      let d = shirtCore(x, y, w1)
      d = -smin(-d, neckHole(x, y, w1), 0.012 * s)
      d = -smin(-d, Math.min(under(x, y, w1), cuff(x, y, w1)), 0.004 * s)
      return smin(d, collar(x, y, w1), 0.008 * s)
    },
    // -------- what is on it
    big = word(String(p.number), 0.2),
    name = word(p.name.toUpperCase().replace(/^(BANG|MAS) /, ''), 0.24),
    sponsor = TEAMS.find((t) => t.id === p.team)!.sponsor.split(' '),
    lines = [sponsor[0], sponsor.slice(1).join(' ')].map((t) => word(t, 0.24)),
    motto = word(text || 'I', 0.22),
    print = (x: number, y: number, back: boolean) => {
      /** -1 = outside, up to 1 on the line; the size of a letter is `h`. */
      const on = (t: ReturnType<typeof word>, x0: number, y0: number, h: number, fat1: number) => soft(t.off((x - x0) / h, (y - y0) / h) * h, fat1 * h + 0.0012, fat1 * h - 0.0012)
      if (plain) return text && !back ? on(motto, 0, top - 0.17 * s, Math.min(0.056 * s, (0.21 * s) / motto.wide), 0.12) : 0
      if (back) {
        x = -x
        return Math.max(on(big, 0, top - 0.268 * s, 0.17 * s, 0.1), on(name, 0, top - 0.058 * s, Math.min(0.034 * s, (0.24 * s) / name.wide), 0.1))
      }
      const h = Math.min(0.036 * s, (0.2 * s) / Math.max(lines[0].wide, lines[1].wide)),
        line = p.team === 'rawa' && !keeper ? 0.162 : 0.138
      return Math.max(on(lines[0], 0, top - line * s, h, 0.1), on(lines[1], 0, top - line * s - h * 1.45, h, 0.1), on(big, -0.082 * s * w, top - 0.048 * s, 0.045 * s, 0.11))
    },
    shirtColour = (x: number, y: number, w1: number): Colour => {
      const [u, v, r] = arm.to(x, y, w1),
        onArm = v < -0.03 * s && Math.hypot(u, r) < 0.115 * s && Math.abs(x) > armL[0]
      let q = c.shirt
      if (plain) {
        const on = (k: number, wide: number) => (Math.abs((((k / wide) % 1) + 1) % 1 - 0.5) < 0.2 ? 1 : 0)
        if (plain !== 'plain') q = mixed(q, c.second, 0.75 * on(y, 0.06 * s))
        if (plain === 'check') q = mixed(q, c.trim, 0.5 * on(x, 0.06 * s))
      } else if (!keeper && p.team === 'rawa') {
        // one yellow band across the chest
        if (!onArm && w1 > 0) q = mixed(q, c.trim, soft(Math.abs(y - top + 0.105 * s), 0.0165 * s, 0.015 * s))
      } else if (!keeper) {
        // one broad light band across the chest
        if (!onArm) q = mixed(q, c.second, soft(Math.abs(y - top + 0.146 * s), 0.052 * s, 0.05 * s))
        if (!onArm) q = mixed(q, c.trim, soft(Math.abs(Math.abs(y - top + 0.146 * s) - 0.056 * s), 0.0045 * s, 0.0035 * s))
      } else q = mixed(c.shirt, c.second, soft(Math.sin((y + Math.abs(x) * 0.8) * 62 / s), -0.05, 0.05) * soft(y, top - 0.02 * s, top - 0.1 * s) * soft(y, top - 0.26 * s, top - 0.16 * s))
      const seam = soft(Math.abs(Math.hypot(v - 0.0 * s) - 0.03 * s), 0.003 * s, 0.001 * s) * (Math.abs(x) > armL[0] * 0.8 ? 0 : 0)
      q = mixed(q, [0, 0, 0], seam * 0.2)
      if (!plain && !onArm && Math.abs(x) < 0.16 * s * w) {
        const k = print(x, y, w1 < 0),
          light = !keeper && p.team === 'kebon'
        // the number on the back covers the band
        if (light && w1 < 0) q = mixed(q, c.shirt, soft(y, top - 0.03 * s, top - 0.034 * s) * soft(y, top - 0.295 * s, top - 0.287 * s))
        q = mixed(q, light && w1 > 0 && y < top - 0.08 * s ? c.trim : c.number, k)
      }
      if (plain && text && !onArm && Math.abs(x) < 0.16 * s * w) q = mixed(q, c.number, print(x, y, w1 < 0))
      if (y < hem + 0.012 * s && !onArm) q = mixed(q, c.trim, soft(y, hem + 0.013 * s, hem + 0.011 * s))
      if (onArm && v < -sleeveLong + 0.021 * s) q = mixed(q, keeper || p.team === 'rawa' ? c.trim : c.second, soft(v, -sleeveLong + 0.022 * s, -sleeveLong + 0.02 * s))
      if (collar(x, y, w1) < 0.0035 * s) q = c.trim
      if (under(x, y, w1) < 0.003 && y < hem + 0.06 * s && y > hem + 0.002) q = mixed(q, [0.05, 0.03, 0.05], 0.55)
      const dust = clamp(0.07 * soft(noise(x * 9, y * 9, w1 * 9 + seed), 0.15, 0.7) * soft(y, top - 0.1 * s, hem))
      return mixed(q, dirt, dust)
    },
    middle = (y: number): Held => {
      const a = soft(y, spine[1] - 0.05 * s, spine[1] + 0.05 * s),
        d = soft(y, chest[1] - 0.06 * s, chest[1] + 0.06 * s)
      return [['hips', 1 - a], ['spine', a * (1 - d)], ['chest', d]]
    },
    /** Where the sleeve ends and the body begins, from the middle of the arm. */
    girth = (0.078 + 0.016 * loose) * s * m2,
    shirtWeights = (x: number, y: number, w1: number): Held => {
      const [u, v, r] = arm.to(x, y, w1),
        side = x > 0 ? 'L' : 'R',
        a = soft(v, 0.045 * s, -0.075 * s) * (1 - soft(Math.hypot(u, r), girth, girth + 0.04 * s)) * soft(Math.abs(x), 0.085 * s * w, 0.165 * s * w),
        f = keeper ? soft(v, -z.arm + 0.045 * s, -z.arm - 0.045 * s) : 0,
        pivot = hips[1] + 0.06 * s,
        low = soft(pivot - y, -0.03 * s, 0.075 * s),
        [right, front] = [0.5 + 0.5 * Math.sin(clamp((x / (0.17 * s * w)) * 2.3, -1, 1) * 1.57), 0.5 + 0.5 * Math.sin(clamp((w1 / (0.12 * s)) * 1.4, -1, 1) * 1.57)]
      if (a > 0.002) return [[`fore${side}`, a * f], [`arm${side}`, a * (1 - f)], ...middle(y).map(([n, k]) => [n, k * (1 - a)] as [Bone, number])]
      return [
        ...middle(y).map(([n, k]) => [n, k * (1 - low)] as [Bone, number]),
        ['hemFL', low * right * front], ['hemFR', low * (1 - right) * front], ['hemBL', low * right * (1 - front)], ['hemBR', low * (1 - right) * (1 - front)],
      ]
    },
    named = (f: (x: number, y: number, w1: number) => Held) => (x: number, y: number, w1: number) => f(x, y, w1).map(([n, k]) => [nr[n], k] as [number, number])
  const reach = 0.62 * s
  out.push({
    ...{ name: 'shirt', field: shirt, colour: shirtColour, weights: named(shirtWeights), net: 0.0072 * s, many: keeper ? 2700 : 2500, sharp: 1.75, dark: 0.6, tint: [0.5, 0.46, 0.58] },
    fine: (x, y, w1) => weave(x, y, w1, 0.4),
    // hems stay even
    worth: (_x, y) => (y < hem + 0.02 * s ? 5 : 1),
    bounds: [[-reach, hem - 0.03 * s, -0.24 * s], [reach, top + 0.12 * s, 0.3 * s]],
  })
  // -------- shorts, or long trousers
  const knee = -(z.thigh),
    legEnd = l.long ? -(z.thigh + z.shin) + 0.035 * s : knee + 0.055 * s,
    lw = 0.55 + 0.45 * m,
    pelvis = loft([
      [hips[1] - 0.075 * s, X(0.07), Z(0.07), 0, 2.2],
      [hips[1] - 0.045 * s, X(0.13), Z(0.1), -0.004 * s, 2.3],
      [hips[1], X(0.152) + 0.02 * b * s, Z(0.115) + 0.02 * b * s, -0.004 * s, 2.4],
      [hips[1] + 0.06 * s, X(0.142) + 0.03 * b * s, Z(0.106) + 0.035 * b * s, 0.01 * b * s, 2.4],
      [hips[1] + 0.1 * s, X(0.13) + 0.025 * b * s, Z(0.098) + 0.03 * b * s, 0.014 * b * s, 2.4],
    ]),
    seat = twin(egg([0.062 * s * w, hips[1] - 0.04 * s, -0.05 * s], [0.075 * s * w, 0.075 * s, 0.06 * s])),
    legCloth = leg.field(
      l.long
        ? loft([
            [legEnd, 0.05 * s, 0.053 * s, 0.002 * s, 2],
            [legEnd + 0.06 * s, 0.053 * s * lw, 0.058 * s * lw, -0.004 * s, 2],
            [knee - 0.09 * s, 0.062 * s * lw, 0.068 * s * lw, -0.01 * s, 2],
            [knee, 0.064 * s * lw, 0.068 * s * lw, 0.004 * s, 2.1],
            [-0.13 * s, 0.084 * s * lw, 0.09 * s * lw, 0, 2.2],
            [0.03 * s, 0.078 * s * lw, 0.092 * s, 0, 2.3],
          ])
        : loft([
            [legEnd, 0.092 * s * lw, 0.098 * s * lw, 0.002 * s, 2.2],
            [-0.13 * s, 0.089 * s * lw, 0.096 * s * lw, 0, 2.2],
            [0.03 * s, 0.078 * s * lw, 0.092 * s, 0, 2.3],
          ]),
    ),
    legHole = leg.field(l.long ? pill([0, legEnd - 0.05 * s, 0], [0, legEnd + 0.012 * s, 0], 0.044 * s) : egg([0, legEnd - 0.004 * s, 0], [0.081 * s * lw, 0.055 * s, 0.087 * s * lw])),
    pantsFolds: Field = (x, y, w1) => {
      const [u, v, r] = leg.to(x, y, w1),
        a = Math.atan2(u, r),
        low = soft(v, 0, legEnd * (l.long ? 0.5 : 1))
      return (
        (l.long ? 0.004 * s * Math.sin(v * 62 / s + 2 * Math.sin(a + seed) + 2 * noise(x * 9, y * 9, w1 * 9)) * (0.35 + soft(Math.abs(v - knee), 0.12 * s, 0) + soft(v, legEnd + 0.12 * s, legEnd)) * 0.7 : 0.005 * s * Math.sin(a * 5 + 1.5 * noise(x * 8, y * 6, w1 * 8 + seed)) * low) +
        0.003 * s * noise(x * 15, y * 11, w1 * 15 + seed)
      )
    },
    pantsCore = melt(0.035 * s, melt(0.03 * s, pelvis, seat), legCloth),
    pants: Field = (x, y, w1) => {
      // under the shirt they keep their distance from it
      const below = y > hem - 0.02 * s ? torso(x, y, w1) + 0.02 * s - 0.05 * s * soft(y, hem + 0.035 * s, hem - 0.012 * s) : -9,
        d = Math.max(pantsCore(x, y, w1), below)
      return Math.max(Math.abs(d) > 0.03 * s ? d - 0.008 * s * Math.sign(d) : d - pantsFolds(x, y, w1), l.long ? -9 : -legHole(x, y, w1))
    },
    legWeights = (x: number, y: number, w1: number): Held => {
      const [, v] = leg.to(x, y, w1),
        side = x > 0 ? 'L' : 'R',
        other = x > 0 ? 'R' : 'L',
        a = soft(v, 0.035 * s, -0.085 * s),
        near = 0.5 * soft(Math.abs(x), 0.045 * s, 0) * soft(v, -0.12 * s, -0.03 * s),
        k = l.long ? soft(v, knee + 0.055 * s, knee - 0.055 * s) : 0
      return [['hips', 1 - a], [`thigh${side}`, a * (1 - near) * (1 - k)], [`thigh${other}`, a * near], [`shin${side}`, a * k * (1 - near)]]
    },
    sock = c.socks
  out.push({
    ...{ name: 'pants', field: pants, weights: named(legWeights), net: 0.0072 * s, many: l.long ? 1700 : 1300, sharp: 1.5, dark: 0.6, tint: [0.45, 0.42, 0.55] },
    fine: (x, y, w1) => weave(x, y, w1, 0.5),
    worth: (x, y, w1) => (leg.to(x, y, w1)[1] < legEnd + 0.02 * s ? 5 : 1),
    bounds: [[-0.34 * s, hips[1] - (l.long ? 0.78 : 0.42) * s, -0.2 * s], [0.34 * s, hips[1] + 0.12 * s, 0.22 * s]],
    colour(x, y, w1) {
      const [u, v, r] = leg.to(x, y, w1)
      let q = c.pants
      const stripe = u > 0 && Math.abs(r) < 0.014 * s && v < 0.02 * s
      if (stripe) q = c.trim
      if (!l.long && v < legEnd + 0.014 * s) q = c.trim
      if (!plain && !l.long && !stripe && x > 0 && w1 > 0) {
        const t = word(String(p.number), 0.2),
          h = 0.042 * s
        q = mixed(q, p.team === 'kebon' && !keeper ? c.shirt : c.number, soft(t.off((u + 0.012 * s) / h, (v - legEnd - 0.035 * s) / h) * h, 0.0055 * s, 0.0035 * s))
      }
      if (!l.long && legHole(x, y, w1) < 0.003) q = mixed(q, [0.05, 0.03, 0.05], 0.6)
      return mixed(q, dirt, clamp(0.12 * soft(noise(x * 11, y * 11, w1 * 11 + seed), 0.05, 0.7) * soft(v, -0.05 * s, legEnd) + (l.long ? 0.35 * soft(v, legEnd + 0.12 * s, legEnd) : 0)))
    },
  })
  // -------- arms and hands
  const gloves = has('gloves'),
    h = s * l.hand,
    wrist = -(z.arm + z.fore),
    fingers = ([[0.031, 0.95, -0.004], [0.0105, 1.04, 0.001], [-0.0105, 1, 0.001], [-0.0305, 0.84, -0.003]] as const).map(([w0, long, bend]) =>
      string([[0, wrist - 0.066 * h, w0 * 0.86 * h, 0.0125 * h], [0.0 + bend * 0.2, wrist - (0.082 + 0.032 * long) * h, w0 * 1.03 * h, 0.0118 * h], [bend * 0.3 - 0.004 * h, wrist - (0.082 + 0.072 * long) * h, w0 * 1.12 * h, 0.0098 * h]], 4),
    ),
    thumb = string([[-0.002 * h, wrist - 0.014 * h, 0.018 * h, 0.018 * h], [-0.004 * h, wrist - 0.048 * h, 0.045 * h, 0.0148 * h], [-0.005 * h, wrist - 0.088 * h, 0.057 * h, 0.0105 * h]], 5),
    hand = melt(0.014 * h, box([0, wrist - 0.046 * h, 0], [0.0165 * h, 0.043 * h, 0.0405 * h], 0.0155 * h), thumb, ball([-0.003 * h, wrist - 0.032 * h, 0.024 * h], 0.019 * h)),
    armSkin = melt(
      0.02 * s,
      string([[0, 0.0, 0, 0.05 * s * m], [0.002 * s, -0.09 * s, 0.002 * s, 0.0475 * s * m], [0, -z.arm + 0.035 * s, 0, 0.038 * s * m2], [0, -z.arm, -0.003 * s, 0.0365 * s * m2], [0.004 * s, -z.arm - 0.06 * s, 0.003 * s, 0.0405 * s * m], [0.002 * s, -z.arm - 0.13 * s, 0.002 * s, 0.0325 * s * m2], [0, wrist + 0.012 * s, 0, 0.0245 * s * m2], [0, wrist - 0.02 * s, 0, 0.0225 * s * m2]], 4, 0.014 * s),
      egg([-0.003 * s, -0.12 * s, 0.018 * s * strong], [0.03 * s * m, 0.07 * s, 0.03 * s * m]),
    ),
    fingersAll = melt(0.0035 * h, ...fingers),
    armField: Field = (x, y, w1) => {
      const [u, v, r] = arm.to(x, y, w1),
        f = fingersAll(u, v, r),
        d = smin(armSkin(u, v, r), smin(hand(u, v, r), f, 0.009 * h), 0.022 * s)
      return gloves ? smin(d - 0.0045 * h * soft(v, wrist + 0.025 * h, wrist + 0.018 * h), Math.max(Math.abs(v - wrist - 0.012 * h) - 0.02 * h, Math.hypot(u, r) - 0.038 * h), 0.006 * h) : d
    },
    armWeights = (x: number, y: number, w1: number): Held => {
      const [, v, r] = arm.to(x, y, w1),
        n = x > 0 ? 'L' : 'R',
        e = soft(v, -z.arm + 0.04 * s, -z.arm - 0.04 * s),
        q = soft(v, wrist + 0.03 * s, wrist - 0.018 * s),
        fist = soft(v, wrist - 0.068 * h, wrist - 0.096 * h),
        tips = soft(v, wrist - 0.108 * h, wrist - 0.126 * h),
        isThumb = soft(r - 0.026 * h - Math.max(0, wrist - 0.066 * h - v) * 0.4, 0.004 * h, 0.018 * h) * soft(v, wrist - 0.01 * h, wrist - 0.03 * h) * soft(v, wrist - 0.112 * h, wrist - 0.096 * h)
      if (isThumb > 0.02) return [[`thumb${n}`, isThumb], [`hand${n}`, 1 - isThumb]]
      return [[`arm${n}`, 1 - e], [`fore${n}`, e * (1 - q)], [`hand${n}`, q * (1 - fist)], [`fist${n}`, q * fist * (1 - tips)], [`tips${n}`, q * tips]]
    }
  out.push({
    ...{ name: 'arms', field: both(armField, arm.field((_u, v) => v + (keeper ? -wrist - 0.03 * s : cutOff ? 0.012 * s : 0.075 * s)), 0.004), weights: named(armWeights), net: 0.0062 * s, many: 2700, dark: 0.5, tint: [0.7, 0.46, 0.42] },
    bounds: [[-0.72 * s, top - 0.62 * s, -0.1 * s], [0.72 * s, top + 0.03 * s, 0.12 * s]],
    sharp: 1,
    worth: (x, y, w1) => (arm.to(x, y, w1)[1] < wrist ? 3.4 : 1),
    colour(x, y, w1, n) {
      const [u, v, r] = arm.to(x, y, w1)
      if (gloves && v < wrist + 0.034 * h) return n[1] * 0 + (u < 0 ? 1 : 0) && v < wrist - 0.02 * h ? hex('#d8c07a') : mixed(hex('#5c7f3c'), hex('#d8c07a'), soft(Math.abs(v - wrist + 0.004 * h), 0.012 * h, 0.009 * h) * 0.8)
      let q = mixed(skin, knuckle, 0.5 * soft(Math.abs(v + z.arm), 0.03 * s, 0) * soft(r, 0.0, -0.03 * s))
      if (v < wrist) {
        q = mixed(q, palm, soft(u, -0.004 * h, -0.013 * h) * 0.75)
        for (const [w0, long] of [[0.031, 0.95], [0.0105, 1.04], [-0.0105, 1], [-0.0305, 0.84]]) {
          const d = Math.hypot((r - w0 * 1.13 * h) / 0.0062, (v - wrist + (0.079 + 0.0745 * long) * h) / 0.0075) / h
          if (u > 0.003 * h) q = mixed(q, mixed(palm, [1, 0.85, 0.78], 0.45), soft(d, 1.05, 0.8))
        }
      }
      const k = 1 + 0.03 * noise(x * 30, y * 30, w1 * 30)
      return [q[0] * k, q[1] * k, q[2] * k]
    },
    fine: (x, y, w1) => (gloves ? 0.0006 * noise(x * 260, y * 260, w1 * 260) : 0),
  })
  // -------- legs and feet
  const g = s * l.foot,
    foot0 = -(z.thigh + z.shin + z.ankle),
    boots = l.feet === 'boots',
    sockTop = boots ? lerp(-(z.thigh + z.shin) + 0.06 * s, knee - 0.075 * s, l.sock) : -9,
    shank = melt(
      0.03 * s,
      string([[0, -0.09 * s, 0, 0.08 * s * m], [0, -0.22 * s, 0.004 * s, 0.067 * s * m], [0, knee + 0.045 * s, 0.002 * s, 0.054 * s * m2], [0, knee - 0.02 * s, 0.0, 0.047 * s * m2], [0, knee - 0.1 * s, -0.006 * s, 0.0465 * s * m], [0, knee - 0.2 * s, -0.004 * s, 0.037 * s * m2], [0, -(z.thigh + z.shin) + 0.03 * s, -0.002 * s, 0.029 * s * m2], [0, -(z.thigh + z.shin) - 0.02 * s, -0.004 * s, 0.03 * s * m2]], 4, 0.016 * s),
      egg([0.004 * s, knee - 0.1 * s, (-0.012 - 0.014 * strong) * s], [0.036 * s * m, 0.075 * s, 0.032 * s * m]),
      egg([0, knee + 0.012 * s, 0.03 * s], [0.032 * s, 0.036 * s, 0.026 * s]),
    ),
    Y = (k: number) => foot0 + k * g,
    toes = ([[-0.026, 0.158, 0.0155], [-0.004, 0.162, 0.0118], [0.0145, 0.153, 0.011], [0.031, 0.139, 0.0105], [0.045, 0.122, 0.01]] as const).map(([x, w0, r]) => pill([x * g * 0.92, Y(0.02), (w0 - 0.05) * g], [x * g, Y(r + 0.001), w0 * g], r * 1.1 * g, r * g)),
    bare = melt(
      0.022 * g,
      egg([0, Y(0.03), -0.036 * g], [0.031 * g, 0.034 * g, 0.036 * g]),
      string([[0, Y(0.07), 0.0, 0.03 * g], [-0.002 * g, Y(0.048), 0.05 * g, 0.03 * g], [0.0, Y(0.027), 0.095 * g, 0.024 * g]], 4),
      egg([0.006 * g, Y(0.021), 0.095 * g], [0.044 * g, 0.021 * g, 0.036 * g]),
      egg([0.012 * g, Y(0.017), 0.03 * g], [0.03 * g, 0.017 * g, 0.07 * g]),
      twin(ball([0.03 * g, Y(0.078), -0.004 * g], 0.011 * g)),
    ),
    sole: Field = (_x, y) => foot0 - y,
    bareFoot: Field = (x, y, w1) => Math.max(smin(bare(x, y, w1), melt(0.004 * g, ...toes)(x, y, w1), 0.012 * g), sole(x, y, w1)),
    last = (by: number): Field =>
      melt(
        0.03 * g,
        egg([0, Y(0.04), -0.034 * g], [(0.034 + by) * g, (0.042 + by) * g, (0.04 + by) * g]),
        string([[0, Y(0.066), 0.004 * g, (0.036 + by) * g], [0, Y(0.05), 0.05 * g, (0.036 + by) * g], [0.002 * g, Y(0.032), 0.1 * g, (0.032 + by) * g], [-0.004 * g, Y(0.027), 0.145 * g, (0.023 + by) * g]], 4),
        egg([0.004 * g, Y(0.027), 0.1 * g], [(0.043 + by) * g, (0.026 + by) * g, (0.05 + by) * g]),
      ),
    upper = both(last(0.002), (_x, y) => Y(0.01) - y, 0.004 * g),
    plate = both(last(0.0065), (_x, y) => Math.max(y - Y(0.017), Y(0.006) - y), 0.005 * g),
    studs = melt(0, ...[[0.026, 0.115], [-0.026, 0.118], [0.03, 0.075], [-0.024, 0.075], [0.018, -0.035], [-0.018, -0.035]].map(([x, w0]) => pill([x * g, Y(0.004), w0 * g], [x * g, Y(0.014), w0 * g], 0.0055 * g, 0.0085 * g))),
    laces = melt(0, ...[0.045, 0.062, 0.079, 0.096].map((q, i) => pill([-0.018 * g, Y(0.083 - i * 0.0095), q * g], [0.018 * g, Y(0.083 - i * 0.0095), (q + (i % 2 ? 0.006 : -0.004)) * g], 0.0036 * g))),
    boot = melt(0.003 * g, cut(upper, melt(0, egg([0, Y(0.108), -0.008 * g], [0.032 * g, 0.035 * g, 0.036 * g])), 0.005 * g), plate, studs, laces),
    sockField: Field = (x, y, w1) => {
      const roll = Math.hypot(Math.max(0, Math.abs(y - sockTop + 0.012 * s) - 0.008 * s), Math.min(0, shank(x, y, w1))) - 0.0085 * s,
        slack = l.sock < 0.9 ? 0.005 * s * Math.sin(y * 210 / s + 2 * Math.sin(Math.atan2(x, w1) + 1)) * soft(y, sockTop, sockTop - 0.02 * s) : 0
      return Math.min(Math.max(shank(x, y, w1) - 0.0055 * s - slack, y - sockTop), Math.max(roll, Math.abs(shank(x, y, w1)) - 0.012 * s))
    },
    guard = has('guards') || boots ? egg([0, knee - 0.17 * s, 0.024 * s], [0.028 * s, 0.075 * s, 0.022 * s]) : null,
    inSock: Field = (x, y, w1) => (guard && l.sock > 0.9 ? smin(sockField(x, y, w1), Math.max(guard(x, y, w1) - 0.004 * s, y - sockTop + 0.03 * s), 0.02 * s) : sockField(x, y, w1)),
    legField = leg.field((x, y, w1) => {
      let d = Math.max(shank(x, y, w1), y + 0.18 * s)
      if (boots) {
        d = smin(d, inSock(x, y, w1), 0.002 * s)
        // the studs end where the ground begins
        d = Math.min(d, Math.max(boot(x, y, w1), sole(x, y, w1)))
      } else d = Math.max(smin(d, bareFoot(x, y, w1), 0.03 * g), sole(x, y, w1))
      return d
    }),
    cover: Field = l.long ? leg.field((_x, y) => y - legEnd - 0.03 * s) : () => -1,
    footWeights = (x: number, y: number, w1: number): Held => {
      const [, v, r] = leg.to(x, y, w1),
        n = x > 0 ? 'L' : 'R',
        k = soft(v, knee + 0.05 * s, knee - 0.05 * s),
        q = soft(v, -(z.thigh + z.shin) + 0.035 * s, -(z.thigh + z.shin) - 0.02 * s),
        t = q * soft(r, z.ball - 0.018 * g, z.ball + 0.018 * g)
      return [[`thigh${n}`, 1 - k], [`shin${n}`, k * (1 - q)], [`foot${n}`, q - t], [`toes${n}`, t]]
    },
    bootC = hex(l.boots),
    worn = p.shoes.startsWith('Worn') || p.shoes.startsWith('Torn')
  out.push({
    ...{ name: 'legs', field: both(legField, cover, 0.003), weights: named(footWeights), net: 0.0068 * s, many: boots ? 2700 : 2500, dark: 0.55, tint: [0.62, 0.44, 0.42], sharp: 1.25 },
    bounds: [[-0.36 * s, -0.03 * s, -0.13 * s], [0.36 * s, hips[1] - 0.06 * s, 0.24 * s]],
    worth: (x, y, w1) => (leg.to(x, y, w1)[1] < Y(0.09) ? 2.4 : 1),
    colour(x, y, w1) {
      const [u, v, r] = leg.to(x, y, w1),
        k = 1 + 0.03 * noise(x * 30, y * 30, w1 * 30)
      let q: Colour
      if (boots && boot(u, v, r) < 0.0028) {
        q = bootC
        if (laces(u, v, r) < 0.0015) q = [0.93, 0.9, 0.82]
        else if (plate(u, v, r) < 0.0018 || studs(u, v, r) < 0.002) q = mixed(bootC, luma(bootC) > 0.5 ? [0.15, 0.15, 0.17] : [0.92, 0.88, 0.8], 0.85)
        else {
          // a slanted stripe on both sides
          const t = (r - 0.03 * g) + (v - Y(0.04)) * 0.7
          if (Math.abs(u) > 0.018 * g && Math.abs(t) < 0.0085 * g && v > Y(0.022) && v < Y(0.07)) q = mixed(bootC, luma(bootC) > 0.5 ? [0.2, 0.2, 0.24] : [0.95, 0.9, 0.8], 0.8)
        }
        if (worn) q = mixed(q, [0.62, 0.5, 0.38], 0.55 * soft(noise(x * 55, y * 55, w1 * 55), 0.05, 0.5))
        return mixed(q, dirt, 0.3 * soft(v, Y(0.055), Y(0.008)) * (0.6 + 0.4 * noise(x * 40, y * 40, w1 * 40)))
      }
      if (boots && v < sockTop + 0.002 * s && inSock(u, v, r) < 0.004 * s) {
        const own = l.socks[x > 0 ? 0 : 1]
        q = own === 'team' ? sock : hex(own)
        const t = sockTop - v
        if (t > 0.026 * s && t < 0.048 * s) q = own === 'team' ? (luma(sock) > 0.55 ? c.pants : [0.97, 0.95, 0.9]) : [0.97, 0.95, 0.9]
        return mixed(q, dirt, 0.1 * soft(v, sockTop, Y(0.08)))
      }
      q = mixed(skin, knuckle, 0.55 * soft(Math.hypot(v - knee - 0.01 * s, u), 0.045 * s, 0.01 * s) * soft(r, 0, 0.03 * s))
      if (!boots) {
        if (v < Y(0.012)) q = mixed(q, palm, 0.5)
        ;[[-0.026, 0.158, 0.0155], [-0.004, 0.162, 0.0118], [0.0145, 0.153, 0.011], [0.031, 0.139, 0.0105], [0.045, 0.122, 0.01]].forEach(([tx, tz, tr]) => {
          const d = Math.hypot(u - tx * g, r - (tz + tr * 0.45) * g) / (tr * g)
          if (v > Y(tr * 1.35)) q = mixed(q, mixed(palm, [1, 0.88, 0.8], 0.5), soft(d, 0.75, 0.55))
        })
        q = mixed(q, dirt, clamp(0.35 * soft(v, Y(0.085), Y(0.01)) + 0.12 * soft(noise(x * 24, y * 24, w1 * 24), 0.1, 0.6) * soft(v, knee - 0.1 * s, Y(0.03))))
      }
      q = mixed(q, dirt, 0.18 * soft(noise(x * 20, y * 20, w1 * 20 + seed), 0.0, 0.6) * soft(Math.hypot(v - knee, u * 1.2), 0.07 * s, 0.02 * s) * soft(r, 0, 0.03 * s))
      if (has('plaster') && x < 0 && r > 0) {
        const [a, d] = [u + 0.006 * s, v - knee + 0.06 * s]
        for (const t of [0.75, -0.75]) {
          const [i, j] = [a * Math.cos(t) - d * Math.sin(t), a * Math.sin(t) + d * Math.cos(t)]
          if (Math.abs(i) < 0.0245 * s && Math.abs(j) < 0.0075 * s) q = mixed(hex('#ecc9a0'), hex('#d9aa7c'), soft(Math.abs(i), 0.008 * s, 0.006 * s) * 0.5)
        }
      }
      return [q[0] * k, q[1] * k, q[2] * k]
    },
    fine(x, y, w1) {
      const [u, v, r] = leg.to(x, y, w1)
      if (boots && v < sockTop && v > Y(0.09)) return 0.0007 * s * Math.sin(Math.atan2(u, r) * 40)
      return 0
    },
  })
  // -------- what he carries
  if (has('bracelet')) {
    const rings = [0.018, 0.0275, 0.036].map((q, i) => ({ v: wrist + q * s, tone: [hex('#d8402f'), hex('#f2c230'), hex('#3f8f4a')][i] })),
      f = arm.field(melt(0, ...rings.map((q): Field => (x, y, w1) => Math.hypot(Math.hypot(x, w1) - 0.0262 * s * m2 - 0.0005, y - q.v) - 0.0047 * s)))
    out.push({
      ...{ name: 'bands', field: (x, y, w1) => (x > 0 ? f(x, y, w1) : 0.02 - x), net: 0.0032 * s, many: 700, sharp: 0.7, dark: 0.6 },
      bounds: [[0.36 * s, top - 0.5 * s, -0.05 * s], [0.62 * s, top - 0.2 * s, 0.05 * s]],
      colour: (x, y, w1) => rings.reduce((best, q) => (Math.abs(arm.to(x, y, w1)[1] - q.v) < Math.abs(arm.to(x, y, w1)[1] - best.v) ? q : best)).tone,
      weights: () => [[nr.foreL, 0.6], [nr.handL, 0.4]],
    })
  }
  if (has('towel')) {
    // a small towel around his neck, both ends hang down in front
    const r0 = 0.021 * s,
      line = string([[0, top + 0.068 * s, -0.092 * s, r0], [0.062 * s, top + 0.073 * s, -0.07 * s, r0], [0.098 * s, top + 0.058 * s, -0.005 * s, r0], [0.085 * s, top + 0.012 * s, 0.075 * s, r0], [0.075 * s, top - 0.07 * s, 0.134 * s * m2, r0], [0.078 * s, top - 0.18 * s, 0.142 * s * m2, r0]], 6),
      flat: Field = (x, y, w1) => {
        const a = Math.abs(x)
        return line(a, y - 0.0, w1)
      }
    out.push({
      ...{ name: 'towel', field: (x, y, w1) => Math.max(flat(x, y, w1) - 0.0025 * s * noise(x * 22, y * 16, w1 * 22), top - 0.17 * s - 0.02 * s * (x > 0 ? 1 : 0) - y), net: 0.007 * s, many: 1500, sharp: 0.8, dark: 0.8 },
      bounds: [[-0.15 * s, top - 0.22 * s, -0.14 * s], [0.15 * s, top + 0.12 * s, 0.2 * s]],
      fine: (x, y, w1) => 0.0011 * noise(x * 240, y * 240, w1 * 240) + 0.002 * Math.sin(y * 60 / s + 3 * noise(x * 10, y * 10, w1 * 10)),
      colour(x, y) {
        const e = y - (top - 0.17 * s - 0.02 * s * (x > 0 ? 1 : 0))
        return (e > 0.018 * s && e < 0.026 * s) || (e > 0.033 * s && e < 0.047 * s) ? hex('#3b6fb0') : hex('#f1e9da')
      },
      weights: (_x, y) => {
        const n = 0.35 * soft(y, top + 0.03 * s, top + 0.08 * s)
        return [[nr.chest, 1 - n], [nr.neck, n]]
      },
    })
  }
  if (has('sarong')) {
    // a sarong, rolled up around the waist over the shorts
    const waist = hips[1] + 0.058 * s,
      rx = X(0.158) + 0.05 * b * s,
      rz = Z(0.121) + 0.066 * b * s,
      cz = 0.022 * b * s,
      ringOf = (y0: number, thick: number, tall: number): Field => (x, y, w1) => {
        const d = torso(x, Math.max(y, hem + 0.012 * s), w1) - 0.014 * s
        return Math.hypot(d, Math.max(0, Math.abs(y - y0 + 0.12 * (w1 - cz)) - tall)) - thick
      },
      skirt = both(ringOf(waist - 0.06 * s, 0.017 * s, 0.075 * s), (_x, y) => waist - 0.125 * s - y),
      fold = (x: number, y: number, w1: number) => 0.0045 * s * Math.sin(Math.atan2(x, w1) * 13 + y * 24 + 2 * noise(x * 8, y * 8, w1 * 8)),
      f: Field = melt(0.012 * s, (x, y, w1) => skirt(x, y, w1) - fold(x, y, w1), (x, y, w1) => ringOf(waist + 0.005 * s, 0.021 * s, 0.008 * s)(x, y, w1) - 0.4 * fold(x, y * 3, w1), egg([0.05 * s, waist + 0.01 * s, cz + rz + 0.022 * s], [0.032 * s, 0.024 * s, 0.022 * s]))
    out.push({
      ...{ name: 'sarong', field: f, net: 0.009 * s, many: 2100, sharp: 1.1, dark: 0.8, tint: [0.45, 0.4, 0.5] },
      bounds: [[-0.3 * s, waist - 0.17 * s, -0.24 * s], [0.3 * s, waist + 0.08 * s, 0.3 * s]],
      fine: (x, y, w1) => weave(x, y, w1, 1.4),
      colour(x, y, w1) {
        // a woven check
        const a = Math.atan2(x, w1 - cz) * 0.17,
          line = (q: number, wide: number, thick: number) => (Math.abs((((q / wide) % 1) + 1) % 1 - 0.5) < thick ? 1 : 0),
          v = y + 0.12 * w1
        let q = hex('#6d2f63')
        q = mixed(q, hex('#2f3f7a'), 0.55 * line(a, 0.052, 0.24))
        q = mixed(q, hex('#2f3f7a'), 0.55 * line(v, 0.052, 0.24))
        q = mixed(q, hex('#f0d9a0'), 0.8 * line(a + 0.026, 0.052, 0.035))
        return mixed(q, hex('#f0d9a0'), 0.8 * line(v + 0.026, 0.052, 0.035))
      },
      weights: (x, y, w1) => {
        const low = soft(y, waist - 0.02 * s, waist - 0.12 * s) * 0.75,
          right = soft(x, -0.07 * s, 0.07 * s),
          front = soft(w1, -0.07 * s, 0.07 * s)
        return (
          [['hips', 1 - low], ['hemFL', low * right * front], ['hemFR', low * (1 - right) * front], ['hemBL', low * right * (1 - front)], ['hemBR', low * (1 - right) * (1 - front)]] as Held
        ).map(([n, k]) => [nr[n], k])
      },
    })
  }
  return out
}
const luma = (c: Colour) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
void grow
void cut
