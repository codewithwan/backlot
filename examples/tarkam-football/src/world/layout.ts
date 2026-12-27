/** Where everything stands around the field. The game puts it there, and `bun sculpt/index.ts ground` works out its shadows. */
import { dice } from './values'

/** What stands there, where (metres from the middle of the field), which way its front looks (0 = towards +z), and how large. */
export type Place = readonly [what: string, x: number, z: number, turn?: number, size?: number]
/** From where the sun shines: low, and from the side of the camera. */
export const FROM = [6.5, 5, 6] as const
/** The shadows of what stands still lie in one picture, so many metres wide. */
export const SHADE = 68
const N = 0,
  S = Math.PI,
  W = Math.PI / 2,
  E = -Math.PI / 2
const near: Place[] = [
  ['goal', 0, -11.5, N],
  ['goal', 0, 11.5, S],
  // north: the side one sees first
  ['banner', -0.6, -14.3, 0.03],
  ['house-mint', -11, -21, 0.06],
  ['shop', -8.4, -15.6, 0.1],
  ['house-peach', -1.6, -22.2, -0.05],
  ['house-blue', 7.8, -21, 0.04],
  ['house-woven', 16.8, -20.2, -0.45],
  ['prayer-house', -4.6, -31, 0.05],
  ['cart', 5.2, -14.6, 0.25],
  ['neighbour-joko', 6.1, -15.5, 0.1],
  ['bench', -6.1, -13.3, 0.12],
  ['neighbour-father', -6.55, -13.35, 0.2],
  ['neighbour-uncle', -5.6, -13.3, -0.05],
  ['bench', -9.9, -13.4, 0.2],
  ['neighbour-father', -10.1, -13.4, 0.4, 0.97],
  ['neighbour-mother', -3.9, -13.5, -0.1],
  ['neighbour-child', -3.0, -13.0, 0.1],
  ['neighbour-aunt', 3.1, -13.7, 0.2],
  ['neighbour-squatting', 3.95, -13.0, -0.2],
  ['neighbour-child', 8.2, -13.1, -0.5, 1.06],
  ['bike-red', -11.9, -14.9, 0.9],
  ['bike-blue', -12.8, -14.3, 1.05],
  ['junk', 9.6, -14.9, -0.2],
  ['laundry', 12.6, -15.6, -0.35],
  // west
  ['house-peach', -20.6, -9.6, W + 0.08],
  ['house-woven', -20.4, -0.6, W - 0.05],
  ['house-mint', -21.2, 8.6, W + 0.04],
  ['laundry', -14.9, -4.8, W + 0.1],
  ['bench', -12.6, 0.7, W],
  ['neighbour-uncle', -12.6, 1.2, W + 0.1],
  ['neighbour-mother', -12.8, -1.0, W - 0.1],
  ['neighbour-child', -12.2, -2.1, W],
  ['neighbour-youth', -12.6, 3.4, W + 0.2],
  ['neighbour-squatting', -11.9, 4.4, W],
  ['bike-red', -14.1, 6.2, 0.6],
  ['junk', -15.6, 3.2, W],
  // south
  ['house-blue', -12.4, 21.6, S - 0.05],
  ['house-peach', -3.2, 22.4, S + 0.04],
  ['house-mint', 6, 21.8, S - 0.03],
  ['house-woven', 15, 21.2, S + 0.35],
  ['laundry', -7.4, 16.6, S + 0.15],
  ['neighbour-youth', -4.4, 13.6, S],
  ['neighbour-aunt', -3.3, 13.9, S - 0.15],
  ['neighbour-child', 3.4, 13.2, S],
  ['neighbour-mother', 4.6, 13.7, S + 0.1],
  ['bench', 6.8, 13.7, S],
  ['neighbour-father', 7.2, 13.7, S - 0.1],
  ['bike-blue', 10.6, 14.6, 2.4],
  // east
  ['house-blue', 21.4, -8.6, E - 0.05],
  ['house-peach', 20.8, 1, E + 0.06],
  ['house-woven', 20.6, 10, E - 0.08],
  ['neighbour-youth', 12.6, -3.4, E],
  ['neighbour-squatting', 11.9, -2.2, E],
  ['neighbour-aunt', 12.7, 0.4, E + 0.1],
  ['bench', 12.6, 3, E],
  ['neighbour-uncle', 12.6, 3.4, E],
  ['neighbour-child', 12.1, 5, E, 0.94],
  ['junk', 15.3, -4.6, E],
  // green between the houses
  ...([[-15.6, -16.4], [-6.4, -19.4], [3.2, -18.8], [12.6, -22.6], [-17.2, -5.4], [-17.4, 4.2], [17, -3.6], [17.4, 5.6], [-8, 19.6], [1.4, 19], [11, 19.4], [-17, 15.8], [18.4, 16]] as const).map(([x, z], i): Place => ['banana', x, z, i * 1.7, 0.85 + 0.35 * dice(i)]),
  ...([[-16.6, -13], [1.6, -26.6], [15.4, -15.2], [-24.6, 3.8], [-15.4, 12.6], [0.8, 26.4], [16, 13.4], [25, 5.4], [-24, -14.6], [24.2, -14]] as const).map(([x, z], i): Place => [i % 2 ? 'rambutan' : 'mango', x, z, i * 2.1, 0.95 + 0.4 * dice(i + 30)]),
  ...([[-7.4, -26.4], [6.2, -27.4], [20.6, -25.8], [-26, -5.6], [-27, 13], [-9, 27.4], [9.6, 27], [26.6, -4], [27, 14], [-19.6, -21]] as const).map(([x, z], i): Place => ['palm', x, z, i * 2.6, 0.85 + 0.35 * dice(i + 60)]),
  ...([[-14.4, -17.6], [-4.4, -18], [13.4, -17.4], [-16.4, 0.6], [15.9, 8.4]] as const).map(([x, z], i): Place => ['pole', x, z, i > 2 ? W : 0]),
  // hens go where they like
  ...([[-7.6, -13], [-7.0, -12.8], [6.9, -13], [-11.5, 7.6], [-11.1, 8.3], [10.9, 8.2], [1.7, 13.1]] as const).map(([x, z], i): Place => ['chicken', x, z, i * 2.3, 0.85 + 0.3 * dice(i + 80)]),
]
/** A fence of bamboo runs along the lanes, with gaps where people go through. */
const fences: Place[] = [
  ...[-15.2, 1.6, 9.7, 12.2].map((x): Place => ['fence', x, -17.6, 0.02]),
  ...[-12.5, -10, 6.8, 9.3, 11.8].map((z): Place => ['fence', -16.6, z, W]),
  ...[-12, -9.5, -6.8, 8.4, 11].map((z): Place => ['fence', 16.2, z, W]),
  ...[-13.8, -11.3, 1.2, 9.6, 12.1].map((x): Place => ['fence', x, 17.4, 0]),
]
/** Old tyres all around the field: the ball comes back from them. src/match/ball.ts knows where they are. */
const TYRES = ['tyre-red', 'tyre-white', 'tyre-blue', 'tyre-yellow'],
  row = (many: number, put: (k: number) => readonly [x: number, z: number, turn: number]): Place[] =>
    Array.from({ length: many }, (_, i): Place => {
      const [x, z, turn] = put((i + 0.5) / many - 0.5)
      return [TYRES[i % 4], x, z, turn + 0.12 * (dice(i * 3 + many) - 0.5), 0.95 + 0.1 * dice(i + many * 7)]
    }),
  tyres = [
    ...[-12.46, 12.46].flatMap((z) => row(28, (k) => [k * 20.3, z, 0])).filter(([, x]) => Math.abs(x) > 1.95),
    ...[-10.26, 10.26].flatMap((x) => row(34, (k) => [x, k * 24.6, W])),
  ]
/** More roofs behind, as far as one looks. */
const HOUSES = ['house-peach', 'house-woven', 'house-mint', 'house-blue']
const behind: Place[] = Array.from({ length: 26 }, (_, i): Place => {
  const a = (i / 26) * Math.PI * 2 + 0.1,
    // a square rather than a ring, like the lanes
    r = (33 + 4.5 * (i % 2) + 3 * dice(i + 100)) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7
  return [HOUSES[Math.floor(dice(i + 120) * 4)], Math.cos(a) * r, Math.sin(a) * r, -a - Math.PI / 2 + 0.5 * (dice(i + 140) - 0.5), 1 + 0.1 * dice(i + 160)]
}).filter(([, x, z]) => Math.hypot(x + 4.6, z + 31) > 7)
const trees: Place[] = Array.from({ length: 34 }, (_, i): Place => {
  const a = (i / 34) * Math.PI * 2,
    r = 30 + 22 * dice(i + 200)
  return [['palm', 'mango', 'rambutan', 'palm'][i % 4], Math.cos(a) * r, Math.sin(a) * r, i * 1.3, 0.95 + 0.6 * dice(i + 220)]
}).filter(([, x, z]) => behind.every(([, u, v]) => Math.hypot(x - u, z - v) > 5) && Math.hypot(x + 4.6, z + 31) > 6)
/** Grass only where nobody runs. */
const grass: Place[] = Array.from({ length: 420 }, (_, i): Place => {
  const [x, z] = [(dice(i + 300) - 0.5) * 42, (dice(i + 800) - 0.5) * 42]
  return ['tuft', x, z, i, 0.6 + 0.9 * dice(i + 1300)]
}).filter(([, x, z]) => Math.abs(x) > 10.2 || Math.abs(z) > 12.4)

export const LAYOUT: readonly Place[] = [...near, ...fences, ...tyres, ...behind, ...trees, ...grass]
/** The wires go from pole to pole. */
export const WIRES = near.filter((p) => p[0] === 'pole').slice(0, 3)
