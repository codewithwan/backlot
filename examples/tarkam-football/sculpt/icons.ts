/** Everything that stands on a button, as a small thing of clay: `bun sculpt/index.ts icons`, or some of them, `bun sculpt/icons.ts shoot pass`.
    A picture has to be understood when it is 34 points large: two or three things at most, large ones, and one colour for what it does. */
import { arrow, ball, box, egg, melt, type Part, photo, pill, round2, slab, star, string, type V3 } from './clay'
import { at, both, cut, type Field, turned } from './field'
import { word } from './letters'

const GOLD = '#ffcf4a',
  CREAM = '#fdf3de',
  SKIN = '#b8744a',
  RED = '#e2424f',
  GREEN = '#4fd07f',
  BLUE = '#4fbdf5',
  ORANGE = '#ff8234',
  WOOD = '#9a6238',
  DARK = '#3a2c3c',
  { PI, abs, atan2, cos, hypot, sin } = Math

/** A light ball with stripes, as the shops at the corner sell it. */
function striped(c: V3, r: number, turn: V3 = [0.5, 0.35, 0.3], one = RED): Part {
  const m = turned(turn)
  return {
    f: ball(c, r),
    shine: 0.9,
    c: (x, y, z) => {
      const [u, v, w] = [x - c[0], y - c[1], z - c[2]],
        [a, b, d] = [m[0] * u + m[3] * v + m[6] * w, m[1] * u + m[4] * v + m[7] * w, m[2] * u + m[5] * v + m[8] * w]
      return abs(b) > r * 0.93 ? GOLD : Math.floor(((atan2(a, d) + PI) / PI) * 4) % 2 ? one : CREAM
    },
  }
}
/** The one of leather: dark fields where twelve corners of a die with twenty sides would be. */
function leather(c: V3, r: number): Part {
  const g = (1 + Math.sqrt(5)) / 2,
    l = hypot(1, g),
    spots = [-1, 1].flatMap((a) => [-g, g].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]])).map((p) => p.map((q) => q / l)),
    m = turned([0.35, 0.4, 0.2])
  return {
    f: ball(c, r),
    shine: 0.5,
    c: (x, y, z) => {
      const [u, v, w] = [x - c[0], y - c[1], z - c[2]],
        q = [m[0] * u + m[3] * v + m[6] * w, m[1] * u + m[4] * v + m[7] * w, m[2] * u + m[5] * v + m[8] * w],
        near = spots.map((p) => (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / r).sort((a, b) => b - a)
      return near[0] > 0.93 || (near[0] - near[1] < 0.022 && near[0] < 0.93) ? DARK : CREAM
    },
  }
}
/** A bare foot to the right with its leg, the sole at 0. Children here play like that. */
function foot(c: V3, turn: number, size = 1, up = 1): Part[] {
  const put = (f: Field): Field => {
      const g = at(c, [0, 0, turn], (x, y, z) => f(x / size, y / size, z / size) * size)
      return g
    },
    toes = [0, 1, 2, 3, 4].map((i) => egg([0.52 - 0.035 * i * i * 0.6, 0.085 - 0.004 * i, 0.12 - 0.075 * i], [0.09 - 0.008 * i, 0.075 - 0.007 * i, 0.05], [0, 0, -0.15]))
  return [
    {
      f: put(melt(0.05, melt(0.14, egg([-0.13, 0.13, 0], [0.17, 0.15, 0.14]), egg([0.2, 0.12, -0.02], [0.33, 0.12, 0.19], [0, 0, -0.12]), pill([-0.1, 0.24, 0], [-0.12, 0.2 + 0.62 * up, 0], 0.125, 0.165)), ...toes)),
      c: SKIN,
      shine: 0.25,
    },
    // the leg of his shorts
    { f: put(cut(pill([-0.12, 0.16 + 0.62 * up, 0], [-0.13, 0.5 + 0.62 * up, 0], 0.235, 0.27), box([-0.12, 0.02 + 0.6 * up, 0], [0.4, 0.13, 0.4], 0.01))), c: '#2f6fd0' },
  ]
}
/** Round lines that say how fast something was. */
const streaks = (l: readonly (readonly [number, number, number, number])[], c = CREAM): Part[] => l.map(([x, y, u, v]) => ({ f: pill([x, y, -0.2], [u, v, -0.2], 0.035, 0.055), c }))
const puff = (x: number, y: number, r: number, c = '#e2bd90'): Part => ({ f: melt(0.05, ball([x, y, 0.1], r), ball([x + r * 0.9, y - r * 0.25, 0.1], r * 0.7), ball([x - r * 0.9, y - r * 0.3, 0.12], r * 0.65)), c })
/** Head and shoulders of a child. */
const child = (x: number, y: number, z: number, shirt: string, hair: string): Part[] => [
  { f: both(egg([x, y - 0.5, z], [0.3, 0.33, 0.2]), box([x, y - 0.3, z], [0.5, 0.36, 0.5], 0.05)), c: shirt },
  { f: melt(0.03, egg([x, y, z], [0.23, 0.245, 0.22]), ball([x - 0.225, y - 0.03, z], 0.055), ball([x + 0.225, y - 0.03, z], 0.055)), c: (u, v, w) => (w > z && hypot((abs(u - x) - 0.085) / 0.034, (v - y + 0.01) / 0.05) < 1 ? DARK : SKIN) },
  { f: cut(melt(0.04, egg([x, y + 0.055, z - 0.02], [0.25, 0.235, 0.24]), egg([x + 0.08, y + 0.27, z + 0.05], [0.12, 0.06, 0.1], [0, 0, 0.5])), box([x, y - 0.13, z + 0.2], [0.17, 0.2, 0.3], 0.08)), c: hair },
]
const jersey = (c: Part['c']): Part[] => [
  {
    f: cut(
      slab(round2([[-0.3, 0.72], [-0.82, 0.42], [-0.66, 0.02], [-0.45, 0.12], [-0.47, -0.4], [-0.45, -0.78], [0, -0.82], [0.45, -0.78], [0.47, -0.4], [0.45, 0.12], [0.66, 0.02], [0.82, 0.42], [0.3, 0.72], [0, 0.62]], 4), 0.24, 0.17),
      ball([0, 0.86, 0.1], 0.28),
      0.03,
    ),
    c,
  },
]
const flame = (k: number, x = 0, y = 0) => round2(([[0.02, 0.98], [0.3, 0.52], [0.58, 0.2], [0.66, -0.28], [0.4, -0.76], [0, -0.9], [-0.42, -0.76], [-0.66, -0.3], [-0.5, 0.12], [-0.34, 0.36], [-0.22, 0.12], [-0.12, 0.5]] as const).map(([a, b]) => [x + a * k, y + b * k] as const))
const BOLT = [[0.12, 0.62], [-0.34, -0.1], [-0.06, -0.1], [-0.16, -0.66], [0.36, 0.12], [0.08, 0.12], [0.28, 0.62]] as const
const MOON = [...Array.from({ length: 19 }, (_, i) => [cos(0.75 + (i / 18) * 4.9) * 0.78, sin(0.75 + (i / 18) * 4.9) * 0.78] as const), ...Array.from({ length: 13 }, (_, i) => [0.3 + cos(5.15 - (i / 12) * 3.95) * 0.6, 0.02 + sin(5.15 - (i / 12) * 3.95) * 0.6] as const)]
const cloud = (y: number, c: string): Part => ({ f: melt(0.1, ball([-0.36, y, 0], 0.32), ball([0.06, y + 0.2, 0.05], 0.42), ball([0.48, y + 0.02, 0], 0.3), pill([-0.4, y - 0.14, 0], [0.5, y - 0.14, 0], 0.2)), c })
const drop = (x: number, y: number, r: number): Part => ({ f: melt(r * 0.7, ball([x, y, 0.1], r), pill([x, y, 0.1], [x + r * 0.35, y + r * 2.1, 0.1], r * 0.7, 0.012)), c: BLUE, shine: 0.8 })
/** A horn on a pole, as it hangs on every prayer-house and at every village match. */
const horn: Part[] = [
  { f: cut(pill([-0.5, -0.08, 0], [0.16, 0.08, 0.12], 0.13, 0.52), box([0.55, 0.16, 0.2], [0.35, 0.9, 0.9], 0.02, [0, -0.2, 0.22])), c: CREAM },
  { f: egg([0.21, 0.09, 0.16], [0.09, 0.53, 0.5], [0, -0.2, 0.22]), c: '#d8d0c4' },
  { f: egg([0.27, 0.105, 0.2], [0.07, 0.4, 0.38], [0, -0.2, 0.22]), c: DARK },
  { f: box([-0.6, -0.1, 0], [0.17, 0.2, 0.2], 0.08, [0, 0, 0.22]), c: RED },
  { f: pill([-0.36, -0.24, 0], [-0.36, -0.74, 0], 0.075), c: WOOD },
]
const ring = (c: string): Part => ({ f: arrow(Array.from({ length: 11 }, (_, i) => [cos(2.2 - i * 0.52) * 0.62, sin(2.2 - i * 0.52) * 0.62] as const), 0.12, 0.3), c })

export const ICONS: Record<string, () => Part[]> = {
  shoot: () => [
    striped([0.44, 0.42, 0.1], 0.42),
    { f: slab(star(0.2, 0.1, 0.52, 0.24, 9, 0.2), 0.08, 0.05, -0.35), c: GOLD, lit: 0.4 },
    ...foot([-0.2, -0.66, 0.1], 0.42, 1.04, 0.5),
  ],
  pass: () => [
    { f: arrow([[-0.74, 0.1], [-0.4, 0.56], [0.1, 0.62], [0.46, 0.34]], 0.115, 0.34, -0.1), c: GREEN },
    striped([-0.36, -0.36, 0.1], 0.44),
  ],
  trick: () => [
    { f: arrow([[-0.86, -0.16], [-0.66, 0.5], [0, 0.74], [0.5, 0.52], [0.72, 0.16]], 0.1, 0.27, -0.1), c: BLUE },
    { f: arrow([[0.84, -0.3], [0.58, -0.66], [0, -0.78], [-0.44, -0.6], [-0.62, -0.38]], 0.1, 0.27, -0.1), c: GOLD },
    striped([0.02, -0.02, 0.1], 0.42),
  ],
  tackle: () => [
    { f: slab(star(0.36, 0.2, 0.68, 0.36, 9, 0.1), 0.1, 0.06, -0.4), c: GOLD, lit: 0.4 },
    striped([0.42, 0.14, 0.05], 0.38),
    ...foot([-0.36, -0.7, 0.12], 0.08, 1.04, 0.72),
  ],
  slide: () => [
    ...foot([0.22, -0.52, 0.1], 0.86, 1.08, 0.56),
    puff(-0.6, -0.62, 0.2),
    puff(-0.14, -0.74, 0.15),
    puff(0.38, -0.72, 0.18),
    ...streaks([[-0.78, 0.8, -0.3, 0.8], [-0.88, 0.58, -0.52, 0.58]]),
  ],
  change: () => [
    ...child(-0.4, -0.08, -0.2, BLUE, '#2b2028'),
    ...child(0.4, -0.2, 0.2, GOLD, '#4a2c20'),
    { f: arrow([[-0.42, 0.52], [-0.1, 0.78], [0.3, 0.74], [0.48, 0.52]], 0.075, 0.2, 0), c: CREAM },
  ],
  special: () => [
    { f: slab(flame(1), 0.3, 0.26, -0.1), c: (_, y) => (y > 0.35 ? '#ffa23c' : y > -0.2 ? ORANGE : '#f2542d'), lit: 0.35 },
    { f: slab(BOLT.map(([x, y]) => [x * 0.86, y * 0.86 - 0.2] as const), 0.14, 0.06, 0.24), c: '#ffe66e', lit: 0.6 },
  ],
  out: () => [
    { f: box([-0.3, 0, -0.1], [0.5, 0.84, 0.1], 0.06), c: WOOD },
    { f: box([-0.3, -0.03, -0.02], [0.37, 0.72, 0.09], 0.04), c: '#3b2130' },
    { f: arrow([[-0.32, 0], [0.4, 0]], 0.15, 0.4, 0.2), c: GOLD },
  ],
  cup: () => [
    { f: string([[-0.42, 0.52, 0, 0.065], [-0.84, 0.5, 0, 0.065], [-0.74, 0, 0, 0.065], [-0.3, -0.12, 0, 0.065]], 8), c: '#f0b22e' },
    { f: string([[0.42, 0.52, 0, 0.065], [0.84, 0.5, 0, 0.065], [0.74, 0, 0, 0.065], [0.3, -0.12, 0, 0.065]], 8), c: '#f0b22e' },
    { f: cut(melt(0.08, both(egg([0, 0.58, 0], [0.55, 0.82, 0.5]), box([0, 0.2, 0], [1, 0.52, 1], 0.03)), pill([0, -0.2, 0], [0, -0.56, 0], 0.13, 0.09)), egg([0, 0.76, 0.12], [0.42, 0.2, 0.36])), c: GOLD, shine: 0.9 },
    { f: slab(star(0, 0.28, 0.24, 0.11, 5), 0.06, 0.03, 0.5), c: CREAM },
    { f: box([0, -0.74, 0], [0.44, 0.15, 0.32], 0.06), c: WOOD },
  ],
  ball: () => [striped([0, 0, 0], 0.88)],
  plastic: () => [striped([0, 0, 0], 0.88)],
  leather: () => [leather([0, 0, 0], 0.88)],
  /** An eel out of the marsh, for Rawa Belut. */
  rawa: () => [
    { f: melt(0.04, string([[-0.82, -0.3, -0.1, 0.03], [-0.5, -0.62, 0, 0.13], [0.02, -0.42, 0.05, 0.19], [0.04, 0, 0.05, 0.2], [-0.42, 0.16, 0, 0.2], [-0.4, 0.62, 0, 0.21], [0.12, 0.66, 0.1, 0.22]], 7), egg([0.42, 0.48, 0.15], [0.42, 0.27, 0.27], [0, 0, -0.32])), c: (x, y, z) => (x > 0.5 && y < 0.43 - (x - 0.5) * 0.4 ? '#d8f5e4' : z < -0.02 ? '#1f9b9a' : '#35c4bd'), shine: 0.7 },
    { f: ball([0.34, 0.64, 0.38], 0.115), c: CREAM },
    { f: ball([0.38, 0.65, 0.47], 0.062), c: DARK, shine: 1 },
    { f: string([[0.3, -0.76, 0, 0.05], [0.5, -0.66, 0, 0.06], [0.68, -0.78, 0, 0.06], [0.88, -0.68, 0, 0.04]], 6), c: '#bfeef7' },
  ],
  /** A rose apple with its leaf, for Kebon Jambu. */
  kebon: () => [
    { f: cut(melt(0.2, egg([0, -0.34, 0], [0.62, 0.5, 0.5]), egg([0, 0.28, 0], [0.27, 0.4, 0.26])), egg([0, -0.86, 0.12], [0.2, 0.12, 0.2]), 0.06), c: (_, y) => (y > 0.42 ? '#ff9a8e' : '#ee3b56'), shine: 0.85 },
    { f: pill([0, 0.58, 0], [0.05, 0.9, 0], 0.05, 0.06), c: WOOD },
    { f: slab(round2([[0.04, 0.68], [0.3, 0.94], [0.84, 0.84], [0.62, 0.5], [0.3, 0.5]]), 0.09, 0.07, 0.1), c: (x, y) => (abs(y - 0.68 - (x - 0.04) * 0.2) < 0.025 ? '#2f9a52' : GREEN) },
  ],
  afternoon: () => [
    { f: slab(star(0, 0, 0.94, 0.6, 10), 0.1, 0.06, -0.2), c: '#ffb02e', lit: 0.4 },
    { f: egg([0, 0, 0], [0.56, 0.56, 0.36]), c: GOLD, lit: 0.45 },
  ],
  puddles: () => [
    { f: egg([0, -0.52, -0.1], [0.92, 0.3, 0.5]), c: '#8a5a3a' },
    { f: egg([0.02, -0.42, 0.14], [0.68, 0.17, 0.4]), c: BLUE, shine: 0.8 },
    drop(0, 0.06, 0.25),
    drop(-0.52, 0.02, 0.13),
    drop(0.54, 0.1, 0.14),
  ],
  rain: () => [cloud(0.34, '#c9d4e4'), drop(-0.46, -0.5, 0.13), drop(0.02, -0.68, 0.15), drop(0.48, -0.48, 0.13)],
  dusk: () => [
    { f: slab(MOON, 0.22, 0.15), c: '#ffe08a', lit: 0.35 },
    { f: slab(star(0.48, 0.34, 0.32, 0.14, 5, 0.15), 0.1, 0.05), c: CREAM, lit: 0.5 },
  ],
  daily: () => jersey((x, y) => (Math.floor((y + 2) / 0.21) % 2 && abs(x) < 0.5 ? '#ffb05a' : CREAM)),
  kit: () => [...jersey('#0e93a5'), { f: (x, y, z) => Math.max(word('10', 0.2).off(x / 0.62, (y + 0.44) / 0.62) * 0.62 - 0.07, abs(z - 0.24) - 0.05), c: CREAM }],
  auto: () => [ring(GREEN), { f: slab([[-0.17, 0.3], [0.34, 0], [-0.17, -0.3]], 0.15, 0.08, 0.1), c: CREAM }],
  again: () => [ring(GOLD)],
  play: () => [{ f: slab([[-0.56, 0.8], [0.86, 0], [-0.56, -0.8]], 0.26, 0.2), c: CREAM }],
  pause: () => [-0.38, 0.38].map((x) => ({ f: box([x, 0, 0], [0.24, 0.76, 0.2], 0.13), c: CREAM })),
  back: () => [{ f: arrow([[0.8, 0], [-0.24, 0]], 0.2, 0.56), c: CREAM }],
  sound: () => [...horn, ...[0.2, 0.42].map((r, i) => ({ f: string([-0.6, -0.2, 0.2, 0.6].map((a) => [0.46 + i * 0.02 + cos(a + 0.2) * r, 0.14 + sin(a + 0.2) * r * 1.5, 0.2, 0.05] as const), 6), c: GOLD }))],
  silent: () => [...horn, { f: pill([-0.78, 0.72, 0.8], [0.78, -0.72, 0.8], 0.1), c: RED }],
  /** What he has in him: legs that still want to run. */
  wind: () => [{ f: slab(BOLT.map(([x, y]) => [x * 1.35, y * 1.35] as const), 0.2, 0.12), c: '#7df0a0', lit: 0.3 }],
  ready: () => [{ f: string([[-0.66, 0, 0, 0.17], [-0.2, -0.46, 0, 0.17], [0.7, 0.56, 0, 0.17]], 1), c: GREEN }],
}
/** The name of the game: fat letters of clay in two rows, a ball in the place of an O. */
export function logo(): Part[] {
  const [up, low] = [word('TARKAM', 0.42), word('F  TBALL', 0.44)],
    row = (w: typeof up, y: number, size: number, fat: number, deep: number, z: number, bend: number): Field => {
      return (x, v, d) => {
        // the row bends like a banner in the wind
        const u = v - y - bend * x * x,
          q = w.off(x / size, u / size) * size - fat
        return Math.hypot(Math.max(q + 0.05, 0), Math.max(abs(d - z) - deep + 0.05, 0)) + Math.min(Math.max(q + 0.05, abs(d - z) - deep + 0.05), 0) - 0.05
      }
    },
    a = row(up, 0.05, 0.74, 0.115, 0.2, 0.1, -0.03),
    // two gaps are left for the balls
    left = -low.wide / 2,
    O = [0, 1].map((n) => (left + 0.56) * 0.46 + 0.308 + n * 0.415),
    b = row(low, -0.8, 0.46, 0.078, 0.12, 0, -0.03)
  return [
    { f: a, c: GOLD, shine: 0.55 },
    { f: b, c: CREAM, shine: 0.3 },
    { f: slab(round2([[-2.55, -0.3], [-2.75, -0.55], [-2.5, -1.0], [-1, -0.86], [1, -0.86], [2.5, -1.0], [2.75, -0.55], [2.55, -0.3], [1, -0.18], [-1, -0.18]], 5), 0.08, 0.06, -0.2), c: '#d8404f' },
    ...O.map((x) => striped([x, -0.8 + 0.23 - 0.03 * x * x, 0.02], 0.2, [0.5, 0.35, x])),
  ]
}
if (import.meta.main) {
  const ask = process.argv.slice(2),
    out = `${import.meta.dir}/../public/assets/icons`,
    all = [...Object.keys(ICONS), 'logo'],
    ids = all.filter((id) => !ask.length || ask.includes(id)),
    wrong = ask.filter((id) => !all.includes(id))
  if (wrong.length) throw new Error(`nobody knows ${wrong.join(', ')}`)
  if (ids.length > 1) {
    const left = [...ids]
    await Promise.all(
      Array.from({ length: 7 }, async () => {
        for (let id = left.shift(); id; id = left.shift()) if (await Bun.spawn([process.execPath, import.meta.path, id], { stdout: 'inherit', stderr: 'inherit' }).exited) process.exitCode = 1
      }),
    )
  } else {
    const [id] = ids
    await Bun.write(`${out}/${id}.png`, id === 'logo' ? photo(logo(), { wide: 760, tall: 280, reach: 1.16, line: 6.5, fine: 2 }) : photo(ICONS[id]()))
    console.log(`${id}: done`)
  }
}
