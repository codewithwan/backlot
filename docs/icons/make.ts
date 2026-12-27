/** The icons and the logo of the guide, made of clay by the same hands as those of Tarkam Football: `bun docs/icons/make.ts`, or some of them,
    `bun docs/icons/make.ts plan film`. Each has to be understood when it is 40 points large: two or three things at most. */
import {
  arrow,
  ball,
  box,
  egg,
  melt,
  type Part,
  photo,
  pill,
  round2,
  slab,
  star,
  string,
} from '../../examples/tarkam-football/sculpt/clay'
import { cut, type Field } from '../../examples/tarkam-football/sculpt/field'
import { word } from '../../examples/tarkam-football/sculpt/letters'

const GOLD = '#ffcf4a',
  CREAM = '#fdf3de',
  RED = '#e2424f',
  GREEN = '#4fd07f',
  BLUE = '#4fbdf5',
  ORANGE = '#ff8234',
  NIGHT = '#3b4a9c',
  WOOD = '#9a6238',
  DARK = '#3a2c3c',
  { PI, abs, cos, floor, hypot, max, min, sin } = Math
const line = (x: number, y: number, u: number, v: number, r = 0.07, z = 0.24, c = DARK): Part => ({
  f: pill([x, y, z], [u, v, z], r),
  c,
})
const card = (x: number, y: number, w: number, h: number, c: string, z = 0.16): Part => ({
  f: box([x, y, z], [w, h, 0.07], 0.05),
  c,
})
/** A window with its bar on top. */
const window = (x: number, y: number, w: number, h: number, z: number, c: string): Part => ({
  f: box([x, y, z], [w, h, 0.1], 0.08),
  c: (_, v) => (v > y + h - 0.2 ? DARK : c),
})
const robot: Part[] = [
  { f: box([0, 0.06, 0], [0.7, 0.56, 0.42], 0.24), c: CREAM, shine: 0.6 },
  { f: box([0, 0.04, 0.36], [0.52, 0.36, 0.14], 0.14), c: DARK, shine: 0.7 },
  ...[-0.22, 0.22].map((x): Part => ({ f: egg([x, 0.06, 0.52], [0.1, 0.16, 0.05]), c: '#58f0ff', lit: 0.6 })),
  ...[-0.74, 0.74].map((x): Part => ({ f: egg([x, 0.04, 0], [0.13, 0.23, 0.23]), c: ORANGE })),
  { f: pill([0, 0.6, 0], [0, 0.8, 0], 0.05), c: DARK },
  { f: ball([0, 0.86, 0], 0.13), c: '#58f0ff', lit: 0.4 },
  { f: box([0, -0.74, -0.05], [0.42, 0.17, 0.3], 0.12), c: ORANGE },
]
const gear = (r: number, many: number): Field => {
  const teeth = Array.from({ length: many * 4 }, (_, i) => {
    const a = ((i + 0.5) / (many * 4)) * 2 * PI,
      q = i % 4 < 2 ? r : r * 0.74
    return [cos(a) * q, sin(a) * q] as const
  })
  return cut(slab(teeth, 0.24, 0.07), pill([0, 0, -1], [0, 0, 1], r * 0.34), 0.04)
}
const clapper: Part[] = [
  { f: box([0, -0.26, 0], [0.8, 0.5, 0.14], 0.07), c: NIGHT },
  {
    f: box([0, 0.36, 0], [0.8, 0.12, 0.15], 0.05),
    c: (x, y) => (floor((x + y * 0.8 + 4) / 0.27) % 2 ? CREAM : DARK),
  },
  {
    f: box([0.02, 0.68, 0], [0.8, 0.12, 0.15], 0.05, [0, 0, 0.2]),
    c: (x, y) => (floor((x - y * 0.8 + 4) / 0.27) % 2 ? CREAM : DARK),
  },
  {
    f: slab(
      [
        [-0.2, 0.04],
        [0.3, -0.26],
        [-0.2, -0.56],
      ],
      0.1,
      0.07,
      0.16,
    ),
    c: GOLD,
    lit: 0.3,
  },
]
const bubble: Field = melt(
  0.04,
  box([0, 0.14, 0], [0.86, 0.56, 0.2], 0.18),
  slab(
    [
      [-0.5, -0.3],
      [-0.62, -0.86],
      [0.02, -0.36],
    ],
    0.14,
    0.05,
  ),
)

export const ICONS: Record<string, () => Part[]> = {
  /** Somebody says what they want. */
  say: () => [{ f: bubble, c: GOLD }, line(-0.48, 0.34, 0.48, 0.34), line(-0.48, 0.06, 0.22, 0.06)],
  /** It is made. */
  make: () => [
    { f: pill([-0.62, -0.7, 0], [0.24, 0.22, 0], 0.13), c: WOOD },
    { f: box([0.32, 0.36, 0.05], [0.26, 0.56, 0.24], 0.08, [0, 0, 0.78]), c: BLUE, shine: 0.5 },
    { f: slab(star(-0.52, 0.52, 0.34, 0.13, 4), 0.09, 0.05, 0.1), c: GOLD, lit: 0.5 },
  ],
  /** Somebody looks. */
  look: () => [
    {
      f: slab(
        round2(
          [
            [-0.94, 0],
            [-0.5, 0.42],
            [0, 0.58],
            [0.5, 0.42],
            [0.94, 0],
            [0.5, -0.42],
            [0, -0.58],
            [-0.5, -0.42],
          ],
          4,
        ),
        0.2,
        0.15,
      ),
      c: CREAM,
    },
    { f: egg([0, 0, 0.16], [0.4, 0.4, 0.17]), c: BLUE, shine: 0.7 },
    { f: egg([0, 0, 0.3], [0.2, 0.2, 0.1]), c: DARK, shine: 1 },
    { f: ball([-0.13, 0.15, 0.38], 0.075), c: CREAM, lit: 0.7 },
  ],
  /** Good. */
  check: () => [
    { f: egg([0, 0, 0], [0.86, 0.86, 0.24]), c: GREEN },
    {
      f: string(
        [
          [-0.42, 0, 0.26, 0.12],
          [-0.12, -0.32, 0.3, 0.12],
          [0.46, 0.36, 0.26, 0.12],
        ],
        1,
      ),
      c: CREAM,
    },
  ],
  plan: () => [
    { f: box([0, 0, 0], [0.92, 0.78, 0.1], 0.1), c: NIGHT },
    card(-0.56, 0.32, 0.22, 0.24, GOLD),
    card(-0.56, -0.28, 0.22, 0.24, CREAM),
    card(0, 0.32, 0.22, 0.24, BLUE),
    card(0.56, 0.32, 0.22, 0.24, GREEN),
    card(0.56, -0.28, 0.22, 0.24, GREEN),
  ],
  screens: () => [
    window(-0.36, 0.34, 0.52, 0.44, -0.12, BLUE),
    window(0.4, -0.36, 0.5, 0.44, 0.1, CREAM),
    {
      f: arrow(
        [
          [0.36, 0.6],
          [0.7, 0.54],
          [0.74, 0.26],
        ],
        0.085,
        0.22,
        0.2,
      ),
      c: GOLD,
    },
  ],
  things: () => robot,
  film: () => clapper,
  sounds: () => [
    {
      f: string(
        [
          [-0.34, -0.5, 0, 0.09],
          [-0.34, 0.6, 0, 0.09],
          [0.56, 0.78, 0, 0.09],
          [0.56, -0.32, 0, 0.09],
        ],
        1,
      ),
      c: BLUE,
    },
    { f: pill([-0.34, 0.5, 0], [0.56, 0.68, 0], 0.17), c: BLUE },
    { f: egg([-0.54, -0.54, 0.05], [0.33, 0.25, 0.22], [0, 0, 0.35]), c: BLUE, shine: 0.6 },
    { f: egg([0.36, -0.36, 0.05], [0.33, 0.25, 0.22], [0, 0, 0.35]), c: BLUE, shine: 0.6 },
  ],
  git: () => [
    {
      f: string(
        [
          [-0.42, -0.6, 0, 0.09],
          [-0.42, 0.6, 0, 0.09],
        ],
        2,
      ),
      c: CREAM,
    },
    {
      f: string(
        [
          [-0.42, -0.34, 0, 0.09],
          [0.1, -0.12, 0, 0.09],
          [0.48, 0.3, 0, 0.09],
        ],
        6,
      ),
      c: CREAM,
    },
    { f: ball([-0.42, 0.62, 0.05], 0.27), c: ORANGE, shine: 0.6 },
    { f: ball([-0.42, -0.6, 0.05], 0.27), c: ORANGE, shine: 0.6 },
    { f: ball([0.5, 0.34, 0.05], 0.27), c: GREEN, shine: 0.6 },
  ],
  /** The finished app, in a parcel. */
  build: () => [
    { f: box([0, -0.02, 0], [0.62, 0.6, 0.6], 0.07, [0.42, 0.7, 0]), c: '#d59a5c' },
    { f: box([0, -0.02, 0], [0.13, 0.62, 0.62], 0.05, [0.42, 0.7, 0]), c: RED },
  ],
  play: () => [
    { f: egg([0, 0, -0.05], [0.88, 0.88, 0.24]), c: RED },
    {
      f: slab(
        [
          [-0.26, 0.44],
          [0.5, 0],
          [-0.26, -0.44],
        ],
        0.12,
        0.09,
        0.2,
      ),
      c: CREAM,
    },
  ],
  engine: () => [
    { f: gear(0.9, 8), c: '#b9c3d6', shine: 0.5 },
    { f: ball([0, 0, 0], 0.24), c: ORANGE, shine: 0.6 },
  ],
  /** Tools for whoever makes it. */
  tools: () => [
    {
      f: melt(
        0.05,
        pill([-0.52, -0.56, 0], [0.3, 0.3, 0], 0.15),
        cut(ball([0.4, 0.42, 0], 0.38), box([0.6, 0.63, 0], [0.32, 0.15, 0.6], 0.03, [0, 0, 0.8]), 0.03),
      ),
      c: BLUE,
      shine: 0.6,
    },
    { f: slab(star(-0.5, 0.5, 0.36, 0.13, 4), 0.09, 0.05), c: GOLD, lit: 0.5 },
  ],
  versions: () => [
    {
      f: cut(
        slab(
          [
            [-0.8, 0.1],
            [-0.1, 0.82],
            [0.74, 0.76],
            [0.8, -0.08],
            [0.1, -0.8],
          ],
          0.13,
          0.1,
        ),
        pill([0.46, 0.46, -1], [0.46, 0.46, 1], 0.13),
        0.03,
      ),
      c: GREEN,
    },
    {
      f: string(
        [
          [0.46, 0.46, 0.1, 0.045],
          [0.72, 0.7, 0.24, 0.045],
          [0.94, 0.9, 0.1, 0.045],
        ],
        5,
      ),
      c: CREAM,
    },
    line(-0.34, 0.08, 0.02, -0.28, 0.07, 0.15, CREAM),
    line(-0.08, 0.32, 0.26, -0.02, 0.07, 0.15, CREAM),
  ],
  guide: () => [
    { f: box([-0.42, 0, 0], [0.48, 0.62, 0.12], 0.06, [0, 0.35, 0]), c: CREAM },
    { f: box([0.42, 0, 0], [0.48, 0.62, 0.12], 0.06, [0, -0.35, 0]), c: CREAM },
    { f: box([0, -0.04, -0.2], [0.94, 0.68, 0.06], 0.05), c: RED },
    ...[0.28, 0.02, -0.24].flatMap((y) => [
      line(-0.68, y, -0.24, y, 0.045, 0.16),
      line(0.24, y, 0.68, y, 0.045, 0.16),
    ]),
  ],
  /** A light of the studio, for what it can draw. */
  light: () => [
    {
      f: cut(
        pill([-0.3, 0.32, 0], [0.24, 0, 0.1], 0.3, 0.46),
        box([0.66, -0.24, 0.2], [0.36, 0.9, 0.9], 0.02, [0, 0, -0.54]),
        0.02,
      ),
      c: NIGHT,
      shine: 0.4,
    },
    { f: egg([0.33, -0.05, 0.12], [0.12, 0.42, 0.42], [0, -0.2, -0.54]), c: '#ffe27a', lit: 0.8 },
    { f: pill([-0.34, 0.1, -0.2], [-0.34, -0.82, -0.2], 0.075), c: WOOD },
    ...[
      [0.62, -0.02, 0.92, 0.04],
      [0.6, -0.34, 0.86, -0.5],
      [0.36, -0.56, 0.44, -0.84],
    ].map(([x, y, u, v]) => line(x, y, u, v, 0.055, 0.1, GOLD)),
  ],
}
/** BACKLOT in fat letters on a strip of film. */
function logo(): Part[] {
  const w = word('BACKLOT', 0.42),
    letters: Field = (x, y, z) => {
      const q = w.off(x / 0.76, (y + 0.38) / 0.76) * 0.76 - 0.115,
        [a, b] = [q + 0.05, abs(z - 0.1) - 0.15]
      return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - 0.05
    }
  return [
    { f: letters, c: GOLD, shine: 0.55 },
    {
      f: slab(
        [
          [-2.95, 0.88],
          [2.95, 0.88],
          [2.95, -0.88],
          [-2.95, -0.88],
        ],
        0.09,
        0.07,
        -0.24,
      ),
      // the holes along both edges
      c: (x, y) => (abs(abs(y) - 0.7) < 0.075 && abs((((x + 9) / 0.36) % 1) - 0.5) < 0.24 ? CREAM : NIGHT),
    },
  ]
}
if (import.meta.main) {
  const ask = process.argv.slice(2),
    all = [...Object.keys(ICONS), 'logo'],
    left = all.filter((id) => !ask.length || ask.includes(id)),
    wrong = ask.filter((id) => !all.includes(id))
  if (wrong.length) throw new Error(`nobody knows ${wrong.join(', ')}`)
  if (left.length === 1) {
    const [id] = left
    await Bun.write(
      `${import.meta.dir}/${id}.png`,
      id === 'logo'
        ? photo(logo(), { wide: 900, tall: 252, reach: 0.98, line: 7, fine: 2 })
        : photo(ICONS[id](), { wide: 160, line: 4.6 }),
    )
    console.log(`${id}: done`)
  } else
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let id = left.shift(); id; id = left.shift())
          if (
            await Bun.spawn([process.execPath, import.meta.path, id], {
              stdout: 'inherit',
              stderr: 'inherit',
            }).exited
          )
            process.exitCode = 1
      }),
    )
}
