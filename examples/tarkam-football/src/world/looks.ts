/** How each player looks. The game needs the sizes, for his bones; `bun sculpt/index.ts` needs all of it, to make his body. */
import { PLAYERS } from '../players'

export type Face = {
  /** How broad the jaw is, how far the chin comes out, how full the cheeks are: 1 is the middle. */ jaw: number
  chin: number
  cheek: number
  /** Nose: how broad and how long. */ nose: number
  long: number
  lips: number
  /** Eyes: how large, and how far their outer corner goes up. */ eye: number
  tilt: number
  /** Brows: how thick, and how far their outer end goes up. */ brow: number
  arch: number
  ears: number
  /** 0 = young, 1 = lines around eyes and mouth. */ age: number
}
export type Hair = 'tuft' | 'crew' | 'curly' | 'cap' | 'parted' | 'shaggy' | 'mohawk' | 'bald' | 'bandana' | 'fringe' | 'peci'
export type Extra = 'bracelet' | 'plaster' | 'nose-plaster' | 'sarong' | 'towel' | 'gloves' | 'guards'
export type Look = {
  /** A child: a large head, short legs, no muscles. */ kid: boolean
  /** Metres. */ tall: number
  /** Shoulders, belly, muscles, head, hands and feet: 1 is the middle, a belly begins at 0. */ wide: number
  belly: number
  limb: number
  head: number
  hand: number
  foot: number
  /** How loose the shirt hangs, 0 to 1. */ loose: number
  /** Metres a second. */ run: number
  sprint: number
  dribble: number
  skin: string
  hair: Hair
  hairColour: string
  tip?: string
  beard: 'none' | 'stubble' | 'goatee' | 'full'
  moustache: number
  face: Face
  feet: 'bare' | 'boots'
  boots: string
  /** Socks, left and right. */ socks: readonly [string, string]
  /** Up to where they go: 1 = to the knee, 0.3 = rolled down. */ sock: number
  long: boolean
  extras: readonly Extra[]
}
export const chance = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453
  return x - Math.floor(x)
}
/** From light to dark, all of them warm. */
export const SKINS = ['#d9a071', '#cb8e5e', '#bd7f50', '#ab6e42', '#9a5f38', '#875030', '#744228', '#5f3522']
const HAIRS: readonly Hair[] = ['tuft', 'parted', 'shaggy', 'mohawk', 'fringe', 'bandana', 'bald', 'crew', 'curly']
/** Somebody nobody has thought of: the same number is always the same one. */
export function anybody(seed: number, kid = false): Look {
  const r = (n: number) => chance(seed * 13.7 + n),
    some = (n: number, a: number, b: number) => a + (b - a) * (r(n) * 0.6 + r(n + 50) * 0.4),
    of = <T>(n: number, l: readonly T[]) => l[Math.floor(r(n) * l.length) % l.length],
    age = kid ? 0 : r(3) ** 1.6
  return {
    kid,
    ...(kid ? { tall: some(1, 1.26, 1.44), wide: some(2, 0.9, 1.04), belly: Math.max(0, some(4, -0.3, 0.5)), limb: some(5, 0.88, 1.06) } : { tall: some(1, 1.57, 1.8), wide: some(2, 0.9, 1.12), belly: Math.max(0, some(4, -0.6, 0.9)), limb: some(5, 0.86, 1.12) }),
    ...{ head: some(6, 0.98, 1.04), hand: some(7, 1.08, 1.18), foot: some(8, 1.08, 1.16), loose: some(9, 0.35, 0.9) },
    ...(kid ? { run: some(10, 2.9, 3.2), sprint: some(11, 4.7, 5.5), dribble: some(12, 2.05, 2.4) } : { run: 4, sprint: 6.5, dribble: 2.7 }),
    skin: SKINS[(seed * 5 + 2) % SKINS.length],
    // one after the other, so that neighbours never have the same
    hair: HAIRS[seed % HAIRS.length],
    hairColour: of(15, ['#1c1310', '#231813', '#2a1c15', '#30211a']),
    beard: 'none',
    moustache: 0,
    face: {
      ...{ jaw: some(20, 0.88, 1.12), chin: some(21, 0.85, 1.1), cheek: some(22, 0.9, 1.25), nose: some(23, 0.85, 1.2), long: 1 },
      ...{ lips: some(25, 0.9, 1.15), eye: some(26, 0.95, 1.05), tilt: some(27, -0.03, 0.09), brow: some(28, 0.75, 1.1), arch: some(29, 0.1, 0.6) },
      ...{ ears: some(30, 0.92, 1.15), age },
    },
    feet: r(31) > 0.75 ? 'bare' : 'boots',
    boots: of(32, ['#3a3f4a', '#f0eadb', '#e4572e', '#2f6fb8', '#f0bd35']),
    socks: ['team', 'team'],
    sock: of(33, [0.9, 0.9, 0.7, 0.35]),
    long: false,
    extras: [...(r(34) > 0.6 ? (['bracelet'] as const) : []), ...(r(35) > 0.75 ? (['plaster'] as const) : [])],
  }
}
/** What makes somebody himself, on top of what chance has given him. */
type Own = Partial<Omit<Look, 'face'>> & { face?: Partial<Face> }
const OWN: Record<string, Own> = {
  // thin and quick, the tuft his mother can not comb down
  ujang: {
    ...{ tall: 1.34, wide: 0.93, belly: 0, limb: 0.92, head: 1.02, loose: 0.9, run: 3.1, sprint: 5.4, dribble: 2.3, skin: '#b9784a' },
    ...{ hair: 'tuft', hairColour: '#2a1a13', tip: '#a8632c', extras: ['bracelet', 'plaster'] },
    face: { jaw: 0.95, cheek: 1, nose: 1, eye: 1.03, brow: 0.95, arch: 0.45, ears: 1.15 },
  },
  // round and unmovable, with the cap he wears to the prayer house
  udin: {
    ...{ tall: 1.3, wide: 1.14, belly: 0.95, limb: 1.16, head: 1.05, loose: 0.3, run: 2.9, sprint: 4.5, dribble: 2, skin: '#a96a40' },
    ...{ hair: 'peci', boots: '#3a3f4a', sock: 0.35, extras: [] },
    face: { jaw: 1.16, cheek: 1.4, nose: 1.15, eye: 0.98, brow: 1.15, arch: 0.3, ears: 1 },
  },
  // the strong one, a plaster over his nose
  togar: {
    ...{ tall: 1.45, wide: 1.08, belly: 0.1, limb: 1.1, head: 0.99, loose: 0.35, run: 3.2, sprint: 5.1, dribble: 2.2, skin: '#a66a40' },
    ...{ hair: 'crew', boots: '#8a5a3c', sock: 0.9, extras: ['nose-plaster'] },
    face: { jaw: 1.12, cheek: 1.05, nose: 1.1, eye: 0.97, brow: 1.25, arch: 0.2, ears: 1 },
  },
  // the tallest, his cap the wrong way round
  slamet: {
    ...{ tall: 1.5, wide: 0.95, belly: 0, limb: 0.92, head: 0.97, loose: 0.7, run: 3.1, sprint: 4.9, dribble: 2.1, skin: '#c98d5c' },
    ...{ hair: 'cap', boots: '#f0eadb', sock: 0.4 },
    face: { jaw: 0.9, cheek: 0.95, nose: 1, eye: 1.02, brow: 0.85, arch: 0.5, ears: 1.2 },
  },
  // the fastest, and never two socks of the same colour
  epen: {
    ...{ tall: 1.38, wide: 0.98, belly: 0, limb: 1, head: 1, loose: 0.5, run: 3.25, sprint: 5.8, dribble: 2.4, skin: '#643b26' },
    ...{ hair: 'curly', hairColour: '#1c1310', boots: '#f0bd35', socks: ['#ee6a3a', '#3f8fd0'], sock: 0.9, extras: ['bracelet'] },
    face: { jaw: 1, cheek: 1.12, nose: 1.2, lips: 1.2, eye: 1.05, brow: 0.95, arch: 0.4, ears: 0.95 },
  },
  cecep: { hair: 'shaggy', tall: 1.42 },
  made: { hair: 'mohawk', tall: 1.4 },
  rizal: { hair: 'parted', tall: 1.36 },
  baso: { hair: 'bandana', tall: 1.27 },
  jali: { hair: 'bald', tall: 1.44, wide: 1.06, limb: 1.08 },
}
/** What they wear: the shirts of the team, or what they had on anyway when somebody came with a ball. */
export const OUTFITS = [
  ['daily', 'Own clothes'],
  ['kit', 'Team kit'],
] as const
export type Outfit = (typeof OUTFITS)[number][0]
/** The name of a body: ujang in his team shirt, ujang-daily as he plays every day. */
export const bodyOf = (id: string, wear: Outfit) => (wear === 'daily' ? `${id}-daily` : id)
export type Daily = {
  shirt: string
  /** Stripes and squares, hems and collar, letters. */ second: string
  trim: string
  pants: string
  cloth: 'plain' | 'stripes' | 'check'
  /** Sleeves cut off with scissors. */ cut?: boolean
  text?: string
  look: Partial<Look>
}
const BARE = { feet: 'bare', long: false } as const,
  SHOES = { feet: 'boots', long: false, sock: 0.3, socks: ['#f2ede0', '#f2ede0'] } as const
/** Rawa Belut wears cold colours by chance and Kebon Jambu warm ones, so that one still sees who belongs to whom. */
export const DAILY: Record<string, Daily> = {
  ujang: { shirt: '#f3efe4', second: '#3f7fb5', trim: '#3f7fb5', pants: '#2c4a78', cloth: 'plain', cut: true, look: { ...BARE, extras: ['bracelet', 'plaster'] } },
  udin: { shirt: '#5fae7c', second: '#e8efdc', trim: '#3c7f58', pants: '#7a5a3a', cloth: 'stripes', look: BARE },
  togar: { shirt: '#2f6d8c', second: '#f3e9cf', trim: '#1f4a63', pants: '#3a3f4a', cloth: 'plain', text: 'JAGOAN', look: { ...SHOES, extras: ['nose-plaster'] } },
  slamet: { shirt: '#7fb6d6', second: '#f4f1e6', trim: '#3b6f94', pants: '#33507a', cloth: 'check', look: { ...BARE, extras: [] } },
  epen: { shirt: '#3a55a0', second: '#ffffff', trim: '#f4f1e6', pants: '#d9dccf', cloth: 'plain', cut: true, text: 'GASS', look: { ...BARE, extras: ['bracelet'] } },
  cecep: { shirt: '#ef8a3c', second: '#fbe6bd', trim: '#a94a1f', pants: '#6b4a34', cloth: 'stripes', look: { ...BARE, extras: [] } },
  made: { shirt: '#c9503f', second: '#f3dcb4', trim: '#6b2430', pants: '#5a5148', cloth: 'check', look: { ...SHOES, boots: '#3a3f4a' } },
  // the red shorts of a primary school
  rizal: { shirt: '#f6c945', second: '#b9402f', trim: '#c8432f', pants: '#b8322c', cloth: 'plain', text: 'LIBUR', look: BARE },
  baso: { shirt: '#e25b4a', second: '#fff0d6', trim: '#fff0d6', pants: '#7a3a2a', cloth: 'plain', cut: true, look: BARE },
  jali: { shirt: '#8e2f3c', second: '#f8d9a0', trim: '#f0b04a', pants: '#cbb892', cloth: 'plain', text: 'MANTAP', look: { ...SHOES, boots: '#e4572e' } },
}
const known = new Map<string, Look>()
export function lookOf(id: string, wear: Outfit = 'kit'): Look {
  if (wear === 'daily') return { ...lookOf(id), ...DAILY[id].look }
  let l = known.get(id)
  if (!l) {
    const p = PLAYERS.find((q) => q.id === id)!,
      from = anybody(p.seed, true),
      { face, ...rest } = OWN[id] ?? {}
    from.feet = p.shoes === 'Barefoot' ? 'bare' : 'boots'
    l = { ...from, ...(p.position === 'keeper' ? { long: true, extras: ['gloves'] as const } : {}), ...rest, face: { ...from.face, ...face } }
    known.set(id, l)
  }
  return l
}
