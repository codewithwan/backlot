/** What stands around the field. Metres; the ground is at y = 0 and the front looks along +z. */
import { ball, box, both, clamp, cut, dice, egg, type Field, melt, noise, pill, smin, soft, string, type V3 } from './field'
import type { Clay } from './head'
import { word } from './letters'
import { hex, mixed } from './paints'
import { finished } from './player'
import type { Baked, Colour } from './skin'

type Stuff = Omit<Clay, 'weights'>
export type Thing = { size: number; coarse: number; parts: () => Stuff[] }
export const thing = ({ size, coarse, parts }: Thing): Baked => finished(parts().map((p) => ({ dark: 0.9, ...p, weights: () => [[0, 1]] })), { size, coarse })

const { abs, floor, hypot, max, min, sin, sqrt } = Math
const frac = (x: number) => x - floor(x)
const shade = (c: Colour, k: number): Colour => [c[0] * k, c[1] * k, c[2] * k]
const EARTH = hex('#9a7048')
/** Rain throws earth against everything that stands on it. */
const splashed = (q: Colour, x: number, y: number, z: number, high = 0.5) => mixed(q, EARTH, 0.65 * soft(y + 0.35 * high * noise(x * 3, y * 3, z * 3), high, 0.02))
/** The nearest of many shapes, and its colour. */
type Painted = readonly [Field, Colour | ((x: number, y: number, z: number) => Colour)]
function set(name: string, l: readonly Painted[], bounds: Stuff['bounds'], net: number, many: number, more: Partial<Stuff> = {}): Stuff {
  return {
    ...{ name, bounds, net, many },
    field: melt(0, ...l.map((e) => e[0])),
    colour(x, y, z) {
      let [best, c]: [number, Painted[1]] = [1e9, l[0][1]]
      for (const [f, q] of l) {
        const d = f(x, y, z)
        if (d < best) [best, c] = [d, q]
      }
      return typeof c === 'function' ? c(x, y, z) : c
    },
    ...more,
  }
}
const wood =
  (c: Colour, along: 0 | 1 | 2 = 1) =>
  (x: number, y: number, z: number): Colour => {
    const p = [x, y, z],
      long = p[along]
    p[along] = 0
    return shade(c, 0.9 + 0.16 * noise(p[0] * 30 + long * 1.2, p[1] * 30 + long * 1.2, p[2] * 30))
  }
const bamboo =
  (c = hex('#c39a4e'), step = 0.4, along: 0 | 1 | 2 = 1) =>
  (x: number, y: number, z: number): Colour => {
    const k = [x, y, z][along] / step,
      near = abs(frac(k) - 0.5)
    return mixed(shade(c, 0.88 + 0.2 * noise(x * 6, y * 2, z * 6) + 0.05 * dice(floor(k + 0.5))), hex('#6e4f28'), 0.75 * soft(near, 0.06, 0.02))
  }
/** Something printed on a flat front. */
const on = (t: ReturnType<typeof word>, x: number, y: number, h: number, fat = 0.1) => soft(t.off(x / h, y / h) * h, fat * h + 0.004, fat * h - 0.004)
/** A ring that a wheel is, in the plane of y and z. */
const ring = ([a, b, c]: V3, r: number, thick: number): Field => (x, y, z) => hypot(hypot(y - b, z - c) - r, x - a) - thick
const disc = ([a, b, c]: V3, r: number, half: number): Field => (x, y, z) => max(hypot(y - b, z - c) - r, abs(x - a) - half)

// ---------------------------------------------------------------- houses
type House = { wide: number; deep: number; wall: string; low: string; roof: string; door: string; kind: 'stone' | 'woven'; tin?: boolean; hip?: boolean; seed: number }
function house(o: House): Thing {
  return {
    ...{ size: 1024, coarse: 7 },
    parts() {
      const { wide: W, deep: D, seed } = o,
        [wall, low, roofC, door] = [o.wall, o.low, o.roof, o.door].map(hex),
        PORCH = 1.35,
        EAVE = 0.55,
        STEEP = 0.62,
        ridge = 2.75 + D * STEEP,
        slant = sqrt(1 + STEEP * STEEP),
        /** The roof over a place: over the porch it goes on, a little flatter. */
        over = (x: number, z: number) => {
          let y = ridge - STEEP * abs(z)
          if (z > D) y = ridge - STEEP * D - 0.36 * (z - D)
          return o.hip ? min(y, ridge + 0.1 - STEEP * 1.15 * (abs(x) - W * 0.45)) : y
        },
        sag = (x: number) => 0.05 * (1 - (x / W) ** 2),
        plane: Field = (x, y, z) => (y - over(x, z) + sag(x)) / slant,
        roof: Field = (x, y, z) => {
          const d = plane(x, y, z)
          return max(d, -d - 0.2, abs(x) - W - EAVE * (o.hip ? 1.1 : 0.8), z - D - PORCH - 0.35, -z - D - EAVE)
        },
        cap = o.hip ? string([[-W * 0.45, ridge + 0.02, 0, 0.1], [0, ridge - 0.03, 0, 0.1], [W * 0.45, ridge + 0.02, 0, 0.1]], 4) : string([[-W - 0.42, ridge + 0.03, 0, 0.1], [0, ridge - 0.03, 0, 0.1], [W + 0.42, ridge + 0.03, 0, 0.1]], 4),
        holes = [
          { x: -W * 0.05, y: 1.18, w: 0.45, h: 0.98, door: true },
          { x: -W * 0.62, y: 1.5, w: 0.48, h: 0.55, door: false },
          { x: W * 0.56, y: 1.5, w: 0.62, h: 0.55, door: false },
        ],
        shell = box([0, 1.6, 0], [W, 1.6, D], 0.03),
        gable: Field = (x, y, z) => max(abs(x) - W + 0.02, abs(z) - D + 0.02, plane(x, y, z) + 0.12, 0.2 - y),
        opening = melt(0, ...holes.map((h) => box([h.x, h.y, D], [h.w, h.h, 0.1], 0.01))),
        walls: Field = (x, y, z) => max(smin(shell(x, y, z), gable(x, y, z), 0.01), plane(x, y, z) + 0.1, -opening(x, y, z)),
        plinth = box([0, 0.1, PORCH / 2 + 0.05], [W + 0.12, 0.13, D + PORCH / 2 + 0.15], 0.03),
        post = (x: number) => (o.kind === 'stone' ? box([x, 1.06, D + PORCH], [0.09, 1.06, 0.09], 0.02) : pill([x, 0, D + PORCH], [x, 2.1, D + PORCH], 0.065)),
        posts = [-W + 0.1, -W * 0.36, W * 0.36, W - 0.1].map(post),
        beam = box([0, over(0, D + PORCH) - 0.3, D + PORCH], [W + 0.1, 0.07, 0.05], 0.015),
        frames = melt(0, ...holes.map((h) => cut(box([h.x, h.y, D + 0.01], [h.w + 0.08, h.h + 0.08, 0.06], 0.015), box([h.x, h.y, D], [h.w - 0.01, h.h - 0.01, 0.3], 0.01)))),
        leaf = melt(0, ...holes.map((h) => (h.door ? box([h.x, h.y, D - 0.03], [h.w, h.h, 0.03], 0.01) : box([h.x, h.y, D - 0.06], [h.w, h.h, 0.015], 0.005)))),
        bars = melt(0, ...holes.filter((h) => !h.door).flatMap((h) => [-0.6, -0.2, 0.2, 0.6].map((k) => pill([h.x + k * h.w, h.y - h.h, D - 0.01], [h.x + k * h.w, h.y + h.h, D - 0.01], 0.018)))),
        lo: V3 = [-W - 0.75, -0.1, -D - 0.7],
        hi: V3 = [W + 0.75, ridge + 0.3, D + PORCH + 0.55]
      return [
        {
          ...{ name: 'walls', field: melt(0, walls, plinth), bounds: [lo, hi], net: 0.07, many: 900 },
          fine: (x, y, z) => (o.kind === 'woven' && y > 0.24 ? 0.012 * (frac(floor((x + z) / 0.09) * 0.5 + floor(y / 0.09) * 0.5) > 0.2 ? 1 : 0) * sin(frac(y / 0.09) * 3.14) : 0.004 * noise(x * 5, y * 5, z * 5)),
          colour(x, y, z) {
            if (plinth(x, y, z) < 0.012) return splashed(mixed(hex('#b3a190'), hex('#8c7a68'), soft(noise(x * 2, y * 2, z * 2), -0.2, 0.5)), x, y, z, 0.2)
            if (o.kind === 'woven') {
              const [i, j] = [floor((x + z) / 0.09), floor(y / 0.09)],
                q = shade(wall, 0.78 + 0.16 * ((i + j) & 1) + 0.2 * dice(i * 7 + j * 31 + seed)),
                stick = abs(frac((x + z) / 1.15) - 0.5) > 0.465
              return splashed(stick ? wood(hex('#6d4a2c'))(x, y, z) : q, x, y, z, 0.7)
            }
            let q = y < 0.95 ? low : wall
            if (abs(y - 0.95) < 0.025) q = shade(low, 0.8)
            q = shade(q, 0.96 + 0.06 * noise(x * 1.3 + seed, y * 1.3, z * 1.3))
            // below the roof it is streaked, and here and there the bricks come through
            q = mixed(q, hex('#6b5a48'), 0.28 * soft(noise(x * 7 + seed, y * 0.7, z * 7), 0.05, 0.6) * soft(y, 1.2, 2.7))
            const bare = soft(noise(x * 1.5 + seed * 3, y * 1.7, z * 1.5) + 0.35 * noise(x * 6, y * 6, z * 6) - 0.22 * y, 0.16, 0.2)
            if (bare > 0) {
              const row = floor(y / 0.085),
                u = (x + z) / 0.21 + (row & 1) * 0.5,
                line = max(soft(abs(frac(y / 0.085) - 0.5), 0.38, 0.45), soft(abs(frac(u) - 0.5), 0.44, 0.48))
              q = mixed(q, mixed(shade(hex('#b3603f'), 0.82 + 0.3 * dice(floor(u) + row * 17)), hex('#b9a78f'), line), bare)
            }
            return splashed(q, x, y, z, 0.62)
          },
        },
        {
          ...{ name: 'roof', field: melt(0.03, roof, cap), bounds: [lo, hi], net: 0.07, many: 1900, sharp: 0.9 },
          fine(x, _y, z) {
            const down = abs(z) * slant
            if (o.tin) return 0.022 * sin((x / 0.13) * 6.28)
            return 0.035 * abs(sin((x / 0.23) * 3.14)) + 0.03 * frac(down / 0.3)
          },
          colour(x, y, z, n) {
            const down = abs(z) * slant
            if (n[1] < -0.25) return hex('#5f4430')
            if (o.tin) {
              const sheet = dice(floor(x / 0.8) + floor(down / 1.7) * 9 + seed),
                rust = soft(noise(x * 1.2 + seed, z * 0.5, 3) + 0.4 * noise(x * 6, z * 3, 1), -0.05 - 0.4 * sheet, 0.5)
              return shade(mixed(roofC, hex('#9a5530'), rust * 0.85), (0.86 + 0.14 * sin((x / 0.13) * 6.28)) * (frac(down / 1.7) < 0.03 ? 0.7 : 1))
            }
            const [i, j] = [floor(x / 0.23), floor(down / 0.3)],
              tile = dice(i * 3.7 + j * 17.3 + (z > 0 ? 5 : 0) + seed),
              q = shade(roofC, (0.76 + 0.36 * tile) * (0.72 + 0.28 * abs(sin((x / 0.23) * 3.14)) ** 0.5) * (frac(down / 0.3) > 0.86 ? 0.62 : 1))
            return mixed(q, hex('#5d5a3a'), 0.55 * soft(noise(x * 0.9 + seed, y, z * 0.9) + 0.3 * noise(x * 5, y, z * 5), 0.1, 0.6))
          },
        },
        set('wood', [
          ...posts.map((f): Painted => [f, o.kind === 'stone' ? (x, y, z) => splashed(shade(wall, 1.02), x, y, z, 0.6) : bamboo()]),
          [beam, wood(hex('#7a5232'), 0)],
          [frames, shade(door, 0.72)],
          [bars, hex('#e9e2d2')],
          [leaf, (x, y, z) => {
            if (abs(x - holes[0].x) > holes[0].w + 0.02) return mixed(hex('#2f3a40'), hex('#dba860'), 0.5 * soft(noise(x * 2, y * 2, z + seed), -0.1, 0.5) * (x > 0 ? 1 : 0.3))
            const [u, v] = [abs(x - holes[0].x) / holes[0].w, abs(frac((y - 0.2) / 0.98) - 0.5) * 2]
            return shade(door, (max(u / 0.72, v / 0.82) > 1 ? 1 : max(u / 0.66, v / 0.76) > 1 ? 0.6 : 0.88) * (0.95 + 0.1 * noise(x * 20, y * 2, 1)))
          }],
        ], [lo, hi], 0.032, 2300, { sharp: 1.1 }),
      ]
    },
  }
}
/** A small house of prayer: white, green, and with a dome of tin. */
const PRAYER: Thing = {
  ...{ size: 1024, coarse: 7 },
  parts() {
    const white = hex('#efe9da'),
      green = hex('#4f8f6a'),
      arch = (x: number, y: number, w: number, h: number): Field => (a, b, c) => max(b < y + h ? abs(a - x) - w : hypot(a - x, b - y - h) - w, y - b, abs(c - 2.4) - 0.16),
      doors = [arch(0, 0.25, 0.55, 1.4), arch(-1.65, 0.9, 0.36, 0.8), arch(1.65, 0.9, 0.36, 0.8)],
      body = cut(box([0, 1.55, 0], [2.7, 1.6, 2.4], 0.03), melt(0, ...doors)),
      roof = melt(0, box([0, 3.2, 0], [3.0, 0.1, 2.75], 0.04), cut(box([0, 3.42, 0], [2.75, 0.22, 2.5], 0.03), box([0, 3.6, 0], [2.6, 0.3, 2.35], 0.02))),
      neck: Field = (x, y, z) => max(hypot(x, z) - 0.95, abs(y - 3.75) - 0.5),
      dome: Field = (x, y, z) => {
        const k = clamp((y - 4.2) / 1.75),
          r = 1.12 * (k < 0.28 ? 0.9 + 0.1 * sin((k / 0.28) * 1.57) : Math.cos(((k - 0.28) / 0.72) * 1.57) ** 0.72)
        return max((hypot(x, z) - r) * 0.7, 4.2 - y, y - 5.95)
      },
      tip = melt(0, pill([0, 5.8, 0], [0, 6.55, 0], 0.035), ball([0, 6.15, 0], 0.1)),
      horn: Field = (x, y, z) => max(hypot(x, y - 3.95) - 0.05 - 0.22 * soft(z, 2.3, 2.75), 2.3 - z, z - 2.78),
      back = box([0, 1.5, 2.24], [2.5, 1.4, 0.02], 0.01),
      steps = melt(0, box([0, 0.06, 2.75], [2.9, 0.1, 0.5], 0.02), box([0, 0.03, 3.2], [1.2, 0.07, 0.35], 0.02)),
      B: Stuff['bounds'] = [[-3.2, -0.1, -2.9], [3.2, 6.7, 3.7]]
    return [
      set('hall', [
        [body, (x, y, z) => splashed(abs(y - 0.75) < 0.05 || doors.some((d) => d(x, y, z) < 0.13) ? green : y < 0.7 ? hex('#a9cdb6') : shade(white, 0.97 + 0.04 * noise(x, y, z)), x, y, z, 0.4)],
        [roof, (_x, y) => (y > 3.32 ? white : green)],
        [steps, hex('#b9ab98')],
        [neck, (x, y, z) => (abs(frac((Math.atan2(x, z) / 6.283) * 12) - 0.5) < 0.24 && abs(y - 3.8) < 0.24 ? hex('#5e8f9c') : white)],
        [back, (x, y) => (abs(x) < 0.6 && y < 2.2 ? mixed(hex('#6b472a'), hex('#4a2f1c'), abs(x) < 0.02 ? 1 : 0) : hex('#3f5f63'))],
      ], B, 0.06, 1900),
      set('dome', [
        [dome, (x, _y, z) => shade(hex('#c3c7c4'), abs(frac((Math.atan2(x, z) / 6.283) * 16) - 0.5) > 0.46 ? 0.72 : 1)],
        [tip, hex('#e3b54a')],
        [horn, hex('#8b9196')],
      ], B, 0.045, 1000, { sharp: 0.7 }),
    ]
  },
}
// ---------------------------------------------------------------- things people made
const GOODS = ['#d8402f', '#f2c230', '#3f8f4a', '#3a7fc0', '#e98a2c', '#f2ead8', '#8c4fa0', '#e56a8a'].map(hex)
const SHOP: Thing = {
  ...{ size: 1024, coarse: 4 },
  parts() {
    const W = 1.75,
      D = 0.95,
      plank = (c: Colour) => (x: number, y: number, z: number) => shade(wood(c, 0)(x, y, z), (frac(y / 0.17) < 0.07 ? 0.55 : 1) * (0.88 + 0.2 * dice(floor(y / 0.17) + 3))),
      legs = [[-W, D], [W, D], [-W, -D], [W, -D]].map(([x, z]) => pill([x, -0.05, z], [x, 2.35, z], 0.05)),
      counter = melt(0, box([0, 0.5, D - 0.05], [W, 0.46, 0.04], 0.01), box([0, 0.98, D - 0.18], [W + 0.08, 0.035, 0.32], 0.012)),
      back = box([0, 1.2, -D], [W, 1.15, 0.03], 0.01),
      ends = melt(0, ...[-W, W].map((x) => box([x, 0.75, -0.02], [0.03, 0.72, D - 0.05], 0.01))),
      shelves = melt(0, ...[1.22, 1.62, 2.02].map((y) => box([0, y, -D + 0.2], [W - 0.06, 0.018, 0.17], 0.006))),
      goods = [0, 1, 2].flatMap((r) => Array.from({ length: 13 }, (_, i): Painted => {
        const n = r * 20 + i,
          x = -W + 0.2 + i * 0.255,
          y = 1.24 + r * 0.4,
          tall = 0.09 + 0.05 * dice(n)
        return [dice(n + 0.4) > 0.45 ? box([x, y + tall, -D + 0.24], [0.085 + 0.02 * dice(n + 2), tall, 0.07], 0.012) : pill([x, y + 0.07, -D + 0.24], [x, y + tall * 1.7, -D + 0.24], 0.062, 0.045), GOODS[floor(dice(n + 0.7) * 8)]]
      })),
      jars = [-1.35, -1.02, 1.3].map((x, i): Painted => [melt(0.02, box([x, 1.17, D - 0.2], [0.12, 0.16, 0.12], 0.05), pill([x, 1.34, D - 0.2], [x, 1.37, D - 0.2], 0.09)), (_a, y) => (y > 1.32 ? hex('#d8402f') : mixed(hex(['#f0d9a0', '#e9b46a', '#f2ead8'][i]), hex('#ffffff'), 0.2))]),
      flask: Painted = [melt(0.01, pill([0.85, 1.05, D - 0.24], [0.85, 1.3, D - 0.24], 0.08), pill([0.85, 1.36, D - 0.24], [0.85, 1.42, D - 0.24], 0.05)), (_x, y) => (y > 1.34 ? hex('#efe6d2') : hex('#c94b5a'))],
      glasses = [-0.5, -0.32, 0.1].map((x, i): Painted => [pill([x, 1.04, D - 0.06 - 0.1 * (i & 1)], [x, 1.13, D - 0.06 - 0.1 * (i & 1)], 0.033, 0.04), hex(i === 1 ? '#5d3420' : '#c97a34')]),
      /** Small bags in long strips. */ strips: Field = (x, y, z) => {
        const u = (frac((x + 1.6) / 0.17) - 0.5) * 0.17,
          v = (frac(y / 0.115) - 0.5) * 0.115
        return max(abs(u) - 0.058, abs(v) - 0.05, abs(z - D - 0.04) - 0.014, abs(x) - 1.55, 1.72 + 0.23 * dice(floor((x + 1.6) / 0.17)) - y, y - 2.24, 0.28 - abs(x - 0.1)) * 0.7
      },
      top = (z: number) => 2.62 - 0.17 * (z + D),
      tin: Field = (x, y, z) => max(abs(y - top(z)) - 0.03, abs(x) - W - 0.25, -z - D - 0.25, z - D - 0.12),
      tarp: Field = (x, y, z) => {
        const k = (z - D) / 1.15,
          y0 = 2.3 - 0.42 * k - 0.1 * sin(clamp(k) * 3.14) * (0.6 + 0.4 * Math.cos(x * 3.6))
        return max(min(abs(y - y0) - 0.022, max(abs(z - D - 1.15) - 0.022, y - 1.9, 1.7 + 0.05 * Math.cos((x / 0.29) * 6.283) - y)), abs(x) - W - 0.1, D - z, z - D - 1.18) * 0.8
      },
      sticks = [-W, W].map((x) => pill([x, 0, D + 1.12], [x, 1.9, D + 1.12], 0.032)),
      board = box([0, 2.72, D + 0.1], [1.5, 0.27, 0.03], 0.012),
      title = word('WARUNG BU SRI', 0.24),
      menu = word('KOPI - MIE REBUS - ES TEH', 0.3),
      B: Stuff['bounds'] = [[-2.1, -0.1, -1.3], [2.1, 3.1, 2.25]]
    return [
      set('stall', [
        ...legs.map((f): Painted => [f, bamboo()]),
        ...sticks.map((f): Painted => [f, bamboo()]),
        [counter, (x, y, z) => (y > 0.94 ? wood(hex('#a87648'), 0)(x, y, z) : splashed(plank(hex('#4f9aa0'))(x, y, z), x, y, z, 0.35))],
        [back, plank(hex('#8a6240'))],
        [ends, plank(hex('#4f9aa0'))],
        [shelves, wood(hex('#a87648'), 0)],
        [tin, (x, y, z) => shade(mixed(hex('#a9acaa'), hex('#9a5530'), 0.8 * soft(noise(x * 1.5, y, z * 1.5), 0, 0.6)), 0.85 + 0.15 * sin(x * 48))],
        [tarp, (x, y, z) => shade(frac(x / 0.58) < 0.5 ? hex('#2f7fc4') : hex('#f1ead9'), z > D + 1.1 ? 0.92 : 1 + 0 * y)],
        [board, (x, y) => {
          if (max(abs(x) - 1.45, abs(y - 2.72) - 0.22) > 0) return hex('#8c2f2a')
          return mixed(mixed(hex('#ffd35a'), hex('#b3221f'), on(title, x, y - 2.7, 0.21, 0.11)), hex('#7d2a1f'), on(menu, x, y - 2.535, 0.085, 0.1))
        }],
      ], B, 0.03, 4200, { sharp: 1 }),
      set('goods', [...goods, ...jars, flask, ...glasses], [[-1.9, 0.98, -1.1], [1.9, 2.4, 1.1]], 0.02, 3600, { sharp: 1.1 }),
      { ...{ name: 'strips', field: strips, bounds: [[-1.7, 1.6, 0.9], [1.7, 2.3, 1.1]], net: 0.02, many: 2200, sharp: 1.1 }, colour: (x, y) => mixed(GOODS[floor(dice(floor((x + 1.6) / 0.17) + 3) * 8)], [1, 1, 1], abs(frac(y / 0.115) - 0.5) < 0.12 ? 0.65 : 0) },
    ]
  },
}
const CART: Thing = {
  ...{ size: 1024, coarse: 3 },
  parts() {
    const blue = hex('#2f78b8'),
      cream = hex('#f2ead8'),
      name = word('BAKSO', 0.24),
      sub = word('MAS JOKO', 0.26),
      chest = box([0, 0.82, 0], [0.8, 0.27, 0.33], 0.02),
      table = box([0, 1.1, 0], [0.86, 0.025, 0.38], 0.01),
      frame = melt(0, ...[[-0.78, 0.3], [0.78, 0.3], [-0.78, -0.3], [0.78, -0.3], [0.02, 0.3], [0.02, -0.3]].map(([x, z]) => box([x, 1.45, z], [0.022, 0.36, 0.022], 0.006))),
      roof: Field = (x, y, z) => max(abs(y - 1.9 + 0.22 * abs(z)) - 0.02, abs(x) - 0.92, abs(z) - 0.46),
      sign = box([0, 1.72, 0.32], [0.78, 0.105, 0.015], 0.006),
      pot = melt(0.01, pill([0.42, 1.14, 0], [0.42, 1.36, 0], 0.2), pill([0.42, 1.52, 0], [0.42, 1.54, 0], 0.03)),
      glass = box([-0.38, 1.37, 0], [0.36, 0.22, 0.26], 0.01),
      balls = Array.from({ length: 16 }, (_, i): Painted => [ball([-0.66 + (i % 8) * 0.08, 1.2 + 0.07 * (i > 7 ? 1 : 0) + 0.18 * dice(i) * 0, 0.27], 0.042), hex('#a98a72')]),
      wheels = [0.37, -0.37].map((z) => at90(ring([z, 0.38, 0.12], 0.33, 0.028))),
      spokes = melt(0, ...[0.37, -0.37].flatMap((z) => Array.from({ length: 8 }, (_, i) => pill([0.12, 0.38, z], [0.12 + 0.32 * Math.cos(i * 0.785), 0.38 + 0.32 * sin(i * 0.785), z], 0.01)))),
      hands = melt(0, ...[0.27, -0.27].map((z) => pill([-0.75, 0.95, z], [-1.32, 1.0, z], 0.024))),
      foot = melt(0, ...[0.27, -0.27].map((z) => pill([-0.68, 0.6, z], [-0.68, 0, z], 0.026))),
      bowls = [0, 1, 2, 3].map((i): Painted => [egg([-0.1 + 0.04 * i, 1.16 + 0.035 * i, 0.3], [0.09, 0.035, 0.09]), i % 2 ? cream : hex('#d8402f')])
    return [
      set('cart', [
        [chest, (x, y, z) => {
          if (abs(z) < 0.32) return splashed(blue, x, y, z, 0.62)
          const u = z > 0 ? x : -x
          let q = max(abs(x) - 0.72, abs(y - 0.82) - 0.2) < 0 ? cream : blue
          q = mixed(q, hex('#c22f28'), on(name, u, y - 0.79, 0.19, 0.11))
          return splashed(mixed(q, blue, on(sub, u, y - 0.665, 0.07, 0.1)), x, y, z, 0.6)
        }],
        [table, hex('#c9ccca')],
        [frame, blue],
        [roof, (x) => (frac(x / 0.3) < 0.5 ? hex('#c22f28') : cream)],
        [sign, (x, y) => mixed(hex('#ffd35a'), hex('#c22f28'), on(word('BAKSO - MIE AYAM', 0.26), x, y - 1.68, 0.09, 0.11))],
        [pot, (_x, y) => (y > 1.4 ? hex('#8f9694') : hex('#c3c8c6'))],
        [glass, hex('#a9c3c4')],
        ...balls, ...bowls,
        ...wheels.map((f): Painted => [f, hex('#2b2723')]),
        [spokes, hex('#b9a78f')],
        [melt(0, hands, foot), wood(hex('#8a6240'), 0)],
      ], [[-1.4, -0.05, -0.55], [1.0, 2.0, 0.55]], 0.0155, 5200),
    ]
  },
}
/** From the plane of a wheel along z to one along x. */
function at90(f: Field): Field {
  return (x, y, z) => f(z, y, x)
}
/** An old scooter-like motorbike with a leg shield, as it stands in every lane. */
const bike = (paint: string): Thing => ({
  ...{ size: 512, coarse: 2 },
  parts() {
    const c = hex(paint),
      dark = hex('#26262a'),
      steel = hex('#b4b8b8'),
      tyres = melt(0, ring([0, 0.28, 0.62], 0.235, 0.045), ring([0, 0.28, -0.6], 0.235, 0.05)),
      rims = melt(0, ...[0.62, -0.6].flatMap((z) => [disc([0, 0.28, z], 0.06, 0.05), ...Array.from({ length: 7 }, (_, i) => pill([0, 0.28, z], [0, 0.28 + 0.21 * sin(i * 0.9), z + 0.21 * Math.cos(i * 0.9)], 0.009))])),
      body = melt(0.07, string([[0, 0.86, 0.42, 0.055], [0, 0.6, 0.3, 0.06], [0, 0.46, 0.08, 0.07], [0, 0.56, -0.2, 0.09], [0, 0.72, -0.56, 0.07], [0, 0.78, -0.82, 0.035]], 5), egg([0, 0.6, -0.36], [0.115, 0.13, 0.32])),
      shield = both(egg([0, 0.62, 0.3], [0.24, 0.32, 0.13], [-0.35, 0, 0]), (x, y, z) => 0.27 - z + 0 * (x + y), 0.02),
      guards = melt(0, both(ring([0, 0.28, 0.62], 0.29, 0.06), (_x, y, z) => 0.36 - y - 0.25 * (0.62 - z), 0.01), both(ring([0, 0.28, -0.6], 0.3, 0.065), (_x, y, z) => 0.4 - y + 0.35 * (z + 0.6), 0.01)),
      fork = melt(0, ...[-0.075, 0.075].map((x) => pill([x, 0.28, 0.62], [x * 0.8, 0.86, 0.42], 0.022))),
      seat = melt(0.03, box([0, 0.8, -0.28], [0.115, 0.045, 0.36], 0.04, [0.05, 0, 0]), egg([0, 0.82, -0.5], [0.12, 0.05, 0.16])),
      bar = string([[-0.33, 0.98, 0.26, 0.017], [-0.18, 1.0, 0.36, 0.017], [0, 0.96, 0.4, 0.03], [0.18, 1.0, 0.36, 0.017], [0.33, 0.98, 0.26, 0.017]], 4),
      grips = melt(0, ...[-1, 1].map((s) => pill([0.24 * s, 0.99, 0.32], [0.35 * s, 0.98, 0.25], 0.025))),
      head = egg([0, 0.95, 0.45], [0.11, 0.09, 0.1]),
      lamp = both(egg([0, 0.95, 0.485], [0.075, 0.065, 0.075]), (_x, _y, z) => 0.51 - z),
      mirrors = melt(0, ...[-1, 1].flatMap((s) => [pill([0.2 * s, 1.0, 0.36], [0.27 * s, 1.2, 0.34], 0.009), egg([0.28 * s, 1.23, 0.34], [0.06, 0.04, 0.014])])),
      motor = melt(0.02, box([0, 0.33, 0.02], [0.11, 0.09, 0.15], 0.03), pill([0, 0.36, 0.1], [0, 0.4, 0.3], 0.065)),
      pipe = string([[0.09, 0.28, 0.16, 0.02], [0.13, 0.2, -0.05, 0.022], [0.15, 0.25, -0.35, 0.036], [0.155, 0.36, -0.82, 0.042]], 5),
      rack = melt(0, ...[-0.08, 0.08].map((x) => pill([x, 0.86, -0.6], [x * 0.8, 0.88, -0.86], 0.012)), pill([-0.07, 0.88, -0.86], [0.07, 0.88, -0.86], 0.012)),
      tail = egg([0, 0.74, -0.86], [0.06, 0.04, 0.035]),
      stand = pill([-0.1, 0.24, -0.05], [-0.25, 0.01, -0.02], 0.014)
    return [
      set('bike', [
        [tyres, (x, y, z) => mixed(dark, EARTH, 0.45 * soft(noise(x * 9, y * 9, z * 9), -0.2, 0.5))],
        [rims, steel],
        [melt(0.02, body, shield), (x, y, z) => splashed(abs(y - 0.6 - 0.1 * z) < 0.02 ? hex('#f2ead8') : c, x, y, z, 0.5)],
        [guards, (x, y, z) => splashed(c, x, y, z, 0.6)],
        [melt(0, fork, bar, mirrors, pipe, rack, stand), steel],
        [seat, hex('#2f2a2c')],
        [grips, dark],
        [head, c],
        [lamp, hex('#fff2c4')],
        [motor, hex('#7f8486')],
        [tail, hex('#d8402f')],
      ], [[-0.42, -0.03, -0.96], [0.42, 1.32, 0.98]], 0.0135, 4600),
    ]
  },
})
const LAUNDRY: Thing = {
  ...{ size: 512, coarse: 2.5 },
  parts() {
    const line = (x: number) => 1.78 - 0.13 * (1 - (x / 1.9) ** 2),
      posts = [-1.95, 1.95].map((x) => melt(0, pill([x, -0.1, 0], [x, 1.92, 0], 0.035), pill([x, 1.6, 0], [x, 1.95, 0.16], 0.02))),
      rope = string([[-1.95, 1.78, 0, 0.012], [-0.9, line(-0.9), 0, 0.012], [0, line(0), 0, 0.012], [0.9, line(0.9), 0, 0.012], [1.95, 1.78, 0, 0.012]], 4),
      flat = (x0: number, wide: number, tall: number, sleeves: boolean): Field => (x, y, z) => {
        const u = abs(x - x0),
          v = line(x0) + 0.01 - y,
          blow = 0.09 * v * sin(x * 7 + x0 * 3) + 0.06 * v,
          sheet = max(u - wide * (1 + 0.08 * v), -v, v - tall - 0.02 * sin(x * 9)),
          arm = sleeves ? max(abs(v - 0.13 - (u - wide) * 0.5) - 0.1, u - wide - 0.17, -v) : 9,
          neck = sleeves ? 0.075 - hypot(x - x0, v) : -9
        return max(min(sheet, arm), neck, abs(z - blow) - 0.017) * 0.8
      },
      cloth: Painted[] = [
        [flat(-1.4, 0.24, 0.62, true), (x, y) => (frac(y / 0.14 + 0.1 * sin(x * 20)) < 0.4 ? hex('#0b7f78') : hex('#0f9a8e'))],
        [flat(-0.62, 0.33, 0.98, false), (x, y) => (abs(frac(x / 0.13) - 0.5) < 0.09 || abs(frac(y / 0.13) - 0.5) < 0.09 ? hex('#f0d9a0') : hex('#7a3558'))],
        [flat(0.12, 0.2, 0.44, true), hex('#f2c230')],
        [flat(0.72, 0.17, 0.5, false), hex('#f2ead8')],
        [flat(1.38, 0.3, 0.86, false), (x, y) => (hypot(frac(x / 0.16) - 0.5, frac(y / 0.16) - 0.5) < 0.24 ? hex('#fff3df') : hex('#d8637a'))],
      ]
    return [set('laundry', [[melt(0, ...posts), bamboo()], [rope, hex('#4a7fb0')], ...cloth], [[-2.15, -0.1, -0.2], [2.15, 2.05, 0.35]], 0.018, 3200)]
  },
}
const FENCE: Thing = {
  ...{ size: 512, coarse: 2 },
  parts: () => [
    set('fence', [
      ...Array.from({ length: 13 }, (_, i): Painted => {
        const x = -1.2 + i * 0.2,
          tall = 0.86 + 0.16 * dice(i + 2)
        return [pill([x, -0.1, 0], [x + 0.04 * (dice(i) - 0.5), tall, 0.03 * (dice(i + 5) - 0.5)], 0.028), bamboo(mixed(hex('#c9a24c'), hex('#8f7a4a'), dice(i + 9)), 0.33)]
      }),
      ...[0.3, 0.7].map((y): Painted => [pill([-1.3, y, 0.05], [1.3, y + 0.02, 0.05], 0.026), bamboo(hex('#a98548'), 0.5, 0)]),
    ], [[-1.35, -0.1, -0.1], [1.35, 1.1, 0.13]], 0.016, 1500),
  ],
}
const BENCH: Thing = {
  ...{ size: 512, coarse: 2 },
  parts: () => [
    set('bench', [
      ...Array.from({ length: 7 }, (_, i): Painted => [pill([-0.95, 0.44, -0.2 + i * 0.066], [0.95, 0.44, -0.2 + i * 0.066], 0.03), bamboo(mixed(hex('#c9a24c'), hex('#a5824a'), dice(i)), 0.45, 0)]),
      [melt(0, ...[-0.78, 0.78].flatMap((x) => [pill([x, 0.38, -0.24], [x, 0.38, 0.24], 0.032), ...[-0.19, 0.19].map((z) => pill([x, -0.05, z], [x, 0.38, z], 0.036))])), bamboo()],
    ], [[-1.05, -0.08, -0.3], [1.05, 0.5, 0.3]], 0.015, 1500),
  ],
}
/** Two posts and a bar of bamboo, bound with cord. The net is made of lines, in the game. */
const GOAL: Thing = {
  ...{ size: 512, coarse: 2 },
  parts() {
    const [w, h, deep] = [1.75, 1.95, 0.9],
      canes = melt(0, ...[-w, w].flatMap((x) => [pill([x, -0.12, 0], [x * 1.01, h + 0.16, 0], 0.056, 0.05), pill([x, -0.05, -deep], [x, h - 0.02, -0.04], 0.032)]))
    return [
      set('goal', [
        [canes, bamboo()],
        [pill([-w - 0.2, h, 0.06], [w + 0.2, h + 0.01, 0.06], 0.05), bamboo(hex('#cfa552'), 0.45, 0)],
        [melt(0, ...[-w, w].map((x) => egg([x, h, 0.03], [0.082, 0.07, 0.115]))), (x, y) => (frac((x + y) / 0.025) < 0.5 ? hex('#3a7fc0') : hex('#2b5f94'))],
        [pill([-w, 0.05, -deep], [w, 0.05, -deep], 0.028), bamboo(hex('#a98548'), 0.45, 0)],
      ], [[-2.05, -0.15, -1], [2.05, 2.2, 0.2]], 0.019, 1500),
    ]
  },
}
const BANNER: Thing = {
  ...{ size: 1024, coarse: 3 },
  parts() {
    const [a, b] = [word('PIALA PAK LURAH', 0.26), word('RAWA BELUT  LAWAN  KEBON JAMBU', 0.28)],
      bend = (x: number, y: number) => 0.09 * sin(x * 1.1) + 0.05 * sin(x * 2.7 + y * 3),
      cloth: Field = (x, y, z) => max(abs(x) - 2.9, abs(y - 2.75 + 0.05 * Math.cos(x * 0.6)) - 0.5, abs(z - bend(x, y)) - 0.02) * 0.85
    return [
      set('banner', [
        [melt(0, ...[-3, 3].map((x) => pill([x, -0.1, 0], [x, 3.9, 0], 0.055, 0.035))), bamboo()],
        [cloth, (x, y, z) => {
          const u = z > bend(x, y) ? x : -x,
            v = y - 2.75
          let q = v < -0.2 ? hex('#1f5f9c') : hex('#ffd04a')
          if (abs(v + 0.2) < 0.012 || abs(v) > 0.47) q = hex('#fff6de')
          q = mixed(q, hex('#b5211f'), on(a, u, v + 0.09, 0.4, 0.115))
          return mixed(q, hex('#fff6de'), on(b, u, v + 0.415, 0.145, 0.105))
        }],
      ], [[-3.15, -0.1, -0.25], [3.15, 3.95, 0.25]], 0.03, 1700),
    ]
  },
}
/** What lies about: old tyres, a bucket, a can, a big bottle for water and a crate. */
const JUNK: Thing = {
  ...{ size: 512, coarse: 2 },
  parts() {
    const tyre = (x: number, y: number, z: number): Field => (a, b, c) => hypot(hypot(a - x, c - z) - 0.24, b - y) - 0.095
    return [
      set('junk', [
        [melt(0, tyre(0, 0.09, 0), tyre(0.04, 0.26, 0.02), tyre(-0.02, 0.43, -0.01)), (x, y, z) => mixed(shade(hex('#33302f'), frac(Math.atan2(x, z) * 6) < 0.25 ? 0.7 : 1), EARTH, 0.4 * soft(noise(x * 6, y * 6, z * 6), -0.1, 0.5))],
        [cut(both(pill([0.58, -0.1, 0.18], [0.58, 0.5, 0.18], 0.12, 0.185), (_x, y) => max(y - 0.32, -y)), pill([0.58, 0.06, 0.18], [0.58, 0.6, 0.18], 0.115, 0.17)), hex('#d8402f')],
        [melt(0.02, box([-0.52, 0.2, 0.12], [0.11, 0.2, 0.16], 0.03), pill([-0.52, 0.4, 0.2], [-0.52, 0.45, 0.2], 0.035)), hex('#e9e2c8')],
        [melt(0.03, pill([0.98, 0.14, -0.05], [0.98, 0.34, -0.05], 0.14), pill([0.98, 0.45, -0.05], [0.98, 0.54, -0.05], 0.045)), (_x, y) => mixed(hex('#6fb2d4'), [1, 1, 1], frac(y / 0.09) < 0.2 ? 0.35 : 0)],
        [cut(box([-1.0, 0.15, -0.05], [0.24, 0.15, 0.17], 0.015), box([-1.0, 0.25, -0.05], [0.21, 0.2, 0.14], 0.01)), hex('#c2542f')],
      ], [[-1.3, -0.03, -0.4], [1.2, 0.65, 0.5]], 0.016, 2300),
    ]
  },
}
const CHICKEN: Thing = {
  ...{ size: 256, coarse: 1 },
  parts() {
    const tail = melt(0.015, ...[-0.5, 0, 0.5].map((k) => string([[0, 0.25, -0.12, 0.03], [0.02 * k, 0.36, -0.2, 0.026], [0.05 * k, 0.4 - 0.05 * abs(k), -0.29, 0.012]], 4)))
    return [
      set('chicken', [
        [melt(0.05, egg([0, 0.2, 0], [0.085, 0.09, 0.135]), string([[0, 0.23, 0.08, 0.055], [0, 0.32, 0.13, 0.036], [0, 0.38, 0.14, 0.036]], 4)), (_x, y, z) => mixed(hex('#b3592a'), hex('#e0a24a'), soft(y + z, 0.28, 0.48))],
        [melt(0, ...[-1, 1].map((s) => egg([0.075 * s, 0.215, -0.02], [0.025, 0.06, 0.1]))), hex('#7d3520')],
        [tail, hex('#25443f')],
        [melt(0, ...[0.115, 0.14, 0.165].map((z, i) => ball([0, 0.42 + (i === 1 ? 0.012 : 0), z], 0.016)), ball([0, 0.345, 0.178], 0.014)), hex('#d0302a')],
        [pill([0, 0.38, 0.165], [0, 0.372, 0.205], 0.013, 0.004), hex('#e9a93a')],
        [melt(0, ...[-1, 1].map((s) => ball([0.03 * s, 0.392, 0.155], 0.008))), hex('#1a1210')],
        [melt(0, ...[-1, 1].flatMap((s) => [pill([0.035 * s, 0.13, 0], [0.04 * s, 0.008, 0.01], 0.009), pill([0.04 * s, 0.008, -0.02], [0.05 * s, 0.006, 0.055], 0.007), pill([0.04 * s, 0.008, 0.01], [0.015 * s, 0.006, 0.05], 0.006)])), hex('#dda23c')],
      ], [[-0.13, -0.01, -0.33], [0.13, 0.47, 0.23]], 0.0065, 1300),
    ]
  },
}
// ---------------------------------------------------------------- what grows
function tree(seed: number, tall: number, wide: number, leaf: string): Thing {
  return {
    ...{ size: 512, coarse: 9 },
    parts() {
      const [dark, light] = [shade(hex(leaf), 0.62), mixed(hex(leaf), hex('#e8d27a'), 0.4)],
        clumps = Array.from({ length: 15 }, (_, i) => {
          const a = i * 2.4 + dice(seed + i),
            r = wide * 0.62 * sqrt((i + 0.4) / 15),
            y = tall * (0.72 + 0.2 * dice(seed + i + 0.3)) - r * 0.32
          return egg([Math.cos(a) * r, y, sin(a) * r], [wide * (0.3 + 0.1 * dice(seed + i + 0.6)), wide * 0.31, wide * (0.3 + 0.1 * dice(seed + i + 0.8))])
        }),
        mass = melt(0.35, ...clumps),
        crown: Field = (x, y, z) => {
          const d = mass(x, y, z)
          return d > 0.7 ? d - 0.3 : d - 0.24 * noise(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.11 * noise(x * 4.6, y * 4.6, z * 4.6)
        },
        trunk = melt(0.12, string([[0, -0.2, 0, 0.3], [0.1, tall * 0.25, 0.05, 0.2], [0.02, tall * 0.55, 0, 0.17], [0, tall * 0.8, 0, 0.1]], 4), ...[0.6, 2.7, 4.6].map((a) => string([[0.05, tall * 0.38, 0, 0.13], [Math.cos(a) * wide * 0.25, tall * 0.6, sin(a) * wide * 0.25, 0.08], [Math.cos(a) * wide * 0.45, tall * 0.76, sin(a) * wide * 0.45, 0.05]], 4))),
        lo: V3 = [-wide * 1.15, -0.2, -wide * 1.15],
        hi: V3 = [wide * 1.15, tall * 1.25, wide * 1.15]
      return [
        {
          ...{ name: 'crown', field: crown, bounds: [[lo[0], tall * 0.3, lo[2]], hi], net: 0.13, many: 2600, dark: 1, tint: [0.42, 0.5, 0.36] },
          fine: (x, y, z) => 0.05 * abs(noise(x * 11, y * 11, z * 11)) + 0.04 * noise(x * 6, y * 6, z * 6),
          colour(x, y, z, n) {
            const leafs = noise(x * 13, y * 13, z * 13),
              k = clamp(0.42 + 0.34 * n[1] + 0.5 * noise(x * 4.6, y * 4.6, z * 4.6) + 0.34 * leafs)
            return mixed(dark, light, k)
          },
        },
        set('trunk', [[trunk, (x, y, z) => shade(hex('#7d6047'), 0.8 + 0.4 * noise(x * 9, y * 2, z * 9))]], [lo, hi], 0.09, 420, { sharp: 0.7, fine: (x, y, z) => 0.03 * noise(x * 10, y * 2.5, z * 10) }),
      ]
    },
  }
}
/** The box a leaf fits in that begins at a place and goes that way. */
const around = (x: number, y: number, z: number, c: number, s: number, long: number, side: number): Stuff['bounds'] => [
  [min(x, x + c * long) - side, y - long * 0.9 - 0.2, min(z, z + s * long) - side],
  [max(x, x + c * long) + side, y + long * 0.45 + 0.2, max(z, z + s * long) + side],
]
const banana = (seed: number): Thing => ({
  ...{ size: 1024, coarse: 5 },
  parts() {
    const stems = [[0, 0, 2.3], [0.62, 0.3, 1.6], [-0.35, 0.62, 1.9]] as const,
      leaves = stems.flatMap(([x, z, tall], q) =>
        Array.from({ length: q ? 6 : 8 }, (_, i) => {
          const a = (i / (q ? 6 : 8)) * 6.283 + dice(seed + q * 9 + i) * 0.7,
            long = (1.35 + 0.6 * dice(seed + i + q)) * (0.6 + 0.2 * tall),
            up = 0.45 + 0.75 * dice(seed + i * 3 + q)
          return { x, z, tall, long, up, c: Math.cos(a), s: sin(a), tone: dice(seed + i * 7 + q) }
        }),
      ),
      /** Along the leaf, across it, and how far under or over it a place is. */
      seen = (l: (typeof leaves)[number], x: number, y: number, z: number) => {
        const [dx, dz] = [x - l.x, z - l.z],
          k = (dx * l.c + dz * l.s) / l.long,
          v = -dx * l.s + dz * l.c,
          q = clamp(k, 0, 1.02)
        return { k, v, off: y - l.tall - l.long * (l.up * q - (l.up + 0.5) * q * q) + abs(v) * 0.42 }
      },
      one = (l: (typeof leaves)[number]): Field => (x, y, z) => {
        const { k, v, off } = seen(l, x, y, z),
          half = 0.26 * max(0, sin(clamp(0.05 + k * 1.0) * 3.1416)) ** 0.55 * (k > 0.25 && frac(k * 4 + (v > 0 ? 0.3 : 0) + l.tone) < 0.12 ? 0.5 : 1),
          bend = 1 + abs(l.up - 2 * (l.up + 0.5) * clamp(k))
        return max(max((abs(off) - 0.036 - 0.02 * soft(abs(v), 0.05, 0)) / bend, abs(v) - half), -k * l.long, (k - 1) * l.long) * 0.75
      },
      trunks = melt(0, ...stems.map(([x, z, tall]) => pill([x, -0.15, z], [x * 1.05, tall + 0.05, z * 1.05], 0.13, 0.07))),
      B: Stuff['bounds'] = [[-2.6, -0.15, -2.6], [2.8, 3.6, 2.9]]
    return [
      ...leaves.map((near): Stuff => ({
        ...{ name: 'leaf', field: one(near), bounds: around(near.x, near.tall, near.z, near.c, near.s, near.long, 0.4), net: 0.036, many: 170, dark: 0.7, tint: [0.45, 0.55, 0.3] },
        colour(x, y, z) {
          const { k, v } = seen(near, x, y, z),
            q = mixed(hex('#5f8f35'), hex('#93b548'), near.tone * 0.7 + 0.2 * sin((k * 9 + abs(v) * 5) * 6))
          return mixed(mixed(q, hex('#cfd98a'), soft(abs(v), 0.03, 0.012)), hex('#b08a3e'), 0.7 * soft(k + 0.12 * noise(x * 9, y * 9, z * 9), 0.86, 1))
        },
      })),
      set('stems', [[trunks, (x, y, z) => mixed(hex('#9aa552'), hex('#7a5a35'), soft(noise(x * 5, y * 2, z * 5) - 0.3 * y, -0.7, 0.1))]], B, 0.06, 380, { sharp: 0.6 }),
    ]
  },
})
const PALM: Thing = {
  ...{ size: 1024, coarse: 8 },
  parts() {
    const top: V3 = [0.9, 7.6, 0.2],
      leaves = Array.from({ length: 13 }, (_, i) => {
        const a = (i / 13) * 6.283 + 0.4 * dice(i)
        return { c: Math.cos(a), s: sin(a), long: 2.5 + 0.6 * dice(i + 5), up: i % 2 ? 0.62 : 0.2, tone: dice(i + 0.5) }
      }),
      one = (l: (typeof leaves)[number]): Field => (x, y, z) => {
        const [dx, dz] = [x - top[0], z - top[2]],
          k = (dx * l.c + dz * l.s) / l.long,
          v = -dx * l.s + dz * l.c,
          q = clamp(k, 0, 1.02),
          off = y - top[1] - l.long * (l.up * q - (l.up + 0.62) * q * q) + abs(v) * 0.75,
          half = 0.46 * max(0, sin(clamp(0.1 + k * 0.95) * 3.1416)) ** 0.5 * (frac(k * 8 - abs(v) * 1.3) < 0.36 ? 0.34 : 1)
        return max((abs(off) - 0.055) / (1.3 + abs(l.up - 2 * (l.up + 0.62) * clamp(k))), abs(v) - half, -k * l.long, (k - 1) * l.long) * 0.7
      },
      trunk = string([[0, -0.3, 0, 0.26], [0.12, 2.4, 0, 0.17], [0.45, 5, 0.1, 0.14], [...top, 0.13]], 5),
      nuts = melt(0, ...[0, 1, 2, 3, 4].map((i) => egg([top[0] + 0.24 * Math.cos(i * 1.3), top[1] - 0.24, top[2] + 0.24 * sin(i * 1.3)], [0.15, 0.18, 0.15]))),
      B: Stuff['bounds'] = [[-2.4, -0.3, -3.1], [4.2, 9.2, 3.4]]
    return [
      ...leaves.map((l): Stuff => ({
        ...{ name: 'leaf', field: one(l), bounds: around(top[0], top[1], top[2], l.c, l.s, l.long, 0.65), net: 0.06, many: 300, dark: 0.7, tint: [0.45, 0.5, 0.3] },
        colour: (x, y, z) => mixed(hex('#5f7f33'), hex('#a3b14c'), clamp(0.45 + 0.6 * noise(x * 2, y * 2, z * 2) + 0.3 * noise(x * 12, y * 12, z * 12))),
      })),
      set('trunk', [[trunk, (x, y, z) => shade(hex('#8f7558'), (0.86 + 0.2 * noise(x * 6, y * 3, z * 6)) * (frac(y / 0.24) < 0.14 ? 0.68 : 1))], [nuts, hex('#8f9a3f')]], B, 0.07, 700, { sharp: 0.55 }),
    ]
  },
}
const TUFT: Thing = {
  ...{ size: 256, coarse: 1 },
  parts: () => [
    set('tuft', Array.from({ length: 11 }, (_, i): Painted => {
      const a = i * 2.4,
        r = 0.03 + 0.055 * dice(i),
        tall = 0.13 + 0.17 * dice(i + 3),
        out = r + 0.05 + 0.13 * dice(i + 7)
      return [
        string([[Math.cos(a) * r, -0.03, sin(a) * r, 0.0135], [Math.cos(a) * (r + 0.03), tall * 0.6, sin(a) * (r + 0.03), 0.0115], [Math.cos(a) * out, tall, sin(a) * out, 0.004]], 3),
        (_x, y) => mixed(mixed(hex('#5d7434'), hex('#a5a850'), clamp(y / 0.26)), hex('#c9b06a'), 0.6 * dice(i + 11)),
      ]
    }), [[-0.3, -0.04, -0.3], [0.3, 0.34, 0.3]], 0.0105, 380),
  ],
}
const POLE: Thing = {
  ...{ size: 256, coarse: 4 },
  parts: () => [
    set('pole', [
      [pill([0, -0.2, 0], [0, 6.8, 0], 0.12, 0.08), (x, y, z) => splashed(shade(hex('#b9b1a4'), 0.95 + 0.1 * noise(x * 4, y * 2, z * 4)), x, y, z, 0.8)],
      [melt(0, box([0, 6.3, 0], [0.7, 0.045, 0.045], 0.01), box([0, 5.8, 0], [0.45, 0.04, 0.04], 0.01)), hex('#6f6a62')],
      [melt(0, ...[-0.6, 0, 0.6].map((x) => pill([x, 6.36, 0], [x, 6.45, 0], 0.045))), hex('#efe9da')],
      [melt(0, string([[0, 5.2, 0.05, 0.03], [0, 5.5, 0.5, 0.03], [0, 5.45, 0.9, 0.03]], 4), egg([0, 5.4, 0.98], [0.11, 0.07, 0.2])), hex('#8b9196')],
    ], [[-0.8, -0.2, -0.2], [0.8, 6.95, 1.25]], 0.04, 900),
  ],
}

/** Half a tyre stands out of the earth, painted by the children of the village: many of them are the wall around the field. */
const tyre = (paint: string): Thing => ({
  ...{ size: 128, coarse: 2 },
  parts: () => {
    const c = hex(paint),
      y0 = 0.02,
      f: Field = (x, y, z) => {
        const r = hypot(x, y - y0) - 0.235,
          // flat where it rolled, and grooves across
          d = Math.pow(Math.abs(r / 0.115) ** 2.8 + Math.abs(z / 0.1) ** 2.8, 1 / 2.8) * 0.1 - 0.1,
          groove = r > 0.08 ? 0.007 * (frac((Math.atan2(x, y - y0) / Math.PI) * 11) < 0.3 ? 1 : 0) : 0
        return Math.max(d + groove, -0.03 - y)
      }
    return [
      {
        ...{ name: 'tyre', field: f, net: 0.02, many: 320, sharp: 1 },
        bounds: [[-0.37, -0.04, -0.12], [0.37, 0.4, 0.12]],
        colour: (x, y, z) => mixed(mixed(c, hex('#33302f'), 0.7 * soft(noise(x * 14, y * 14, z * 14), 0.25, 0.6)), EARTH, 0.55 * soft(y, 0.13, 0)),
      } as Stuff,
    ]
  },
})
export const THINGS: Record<string, Thing> = {
  'tyre-red': tyre('#d8432f'),
  'tyre-yellow': tyre('#f2bd2e'),
  'tyre-blue': tyre('#2f83b8'),
  'tyre-white': tyre('#efe8d8'),
  'house-mint': house({ ...{ wide: 3.3, deep: 2.3, wall: '#a9d3bd', low: '#5f9c8a', roof: '#b0573a', door: '#8a5a34' }, kind: 'stone', seed: 1 }),
  'house-peach': house({ ...{ wide: 2.9, deep: 2.5, wall: '#f0c795', low: '#c9764f', roof: '#a34d36', door: '#3f7f8c' }, kind: 'stone', hip: true, seed: 7 }),
  'house-blue': house({ ...{ wide: 3.6, deep: 2.2, wall: '#9cc4dc', low: '#4f7fa8', roof: '#8f9694', door: '#e0b04a' }, kind: 'stone', tin: true, seed: 12 }),
  'house-woven': house({ ...{ wide: 2.8, deep: 2.1, wall: '#d3ab6c', low: '#d3ab6c', roof: '#96503a', door: '#4f7a4a' }, kind: 'woven', seed: 21 }),
  ...{ 'prayer-house': PRAYER, shop: SHOP, cart: CART, 'bike-red': bike('#c22f28'), 'bike-blue': bike('#2f6fb0'), laundry: LAUNDRY, fence: FENCE, bench: BENCH, goal: GOAL, banner: BANNER, junk: JUNK, chicken: CHICKEN },
  tuft: TUFT,
  ...{ mango: tree(3, 5.4, 2.9, '#5f8a3a'), rambutan: tree(11, 4.3, 2.2, '#7a9a3e'), banana: banana(4), palm: PALM, pole: POLE },
}
