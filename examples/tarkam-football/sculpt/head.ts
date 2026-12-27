/** A head: skin, eyes, lids, brows, teeth, and what grows on it. Everything in here is in shares of the height of the head, from the middle of the
    chin; `at the end` it is put where the head of the player is. */
import type { Look } from '../src/world/looks'
import { EYE, MOUTH, nr, type Bone, type Sizes } from '../src/world/body/bones'
import { ball, both, box, clamp, cut, dice, egg, type Field, grow, lerp, melt, noise, pill, smin, soft, string, twin } from './field'
import { hex, mixed, type Paints } from './paints'
import type { Bounds } from './mesh'
import type { Colour, Part } from './skin'

export type Clay = Omit<Part, 'mesh'> & { bounds: Bounds; /** How fine the net is, and how many sides stay. */ net: number; many: number; worth?: Field }
type Raw = Omit<Clay, 'weights'> & { weights: (x: number, y: number, z: number) => [Bone, number][] }

export function headParts(l: Look, z: Sizes, c: Paints): Clay[] {
  const f = l.face,
    H = z.head,
    E = { ...EYE, r: EYE.r * f.eye },
    W = MOUTH.wide,
    nose = f.nose,
    // --- the head without anything on it: nearly a ball, with full cheeks and a small chin
    skull = melt(0.16, egg([0, 0.6, -0.03], [0.4, 0.4, 0.42]), egg([0, 0.33, 0.03], [0.35 * (0.7 + 0.3 * f.jaw), 0.3, 0.335])),
    jaw = melt(0.1, egg([0, 0.17, 0.08], [0.23 * f.jaw, 0.15, 0.25]), egg([0, 0.055 - 0.012 * f.chin, 0.2], [0.075 * f.jaw, 0.05, 0.065 * f.chin])),
    cheeks = twin(egg([0.18, 0.265, 0.17], [0.13, 0.11 * f.cheek, 0.12 * (0.6 + 0.4 * f.cheek)])),
    round: Field = (x, y, w) => smin(smin(skull(x, y, w), jaw(x, y, w), 0.13), cheeks(x, y, w), 0.12),
    ahead = (g: Field, x: number, y: number) => {
      let w = 0.6
      for (let i = 0; i < 40; i++) w -= Math.max(5e-4, g(x, y, w) * 0.8)
      return w
    },
    ears = twin(
      cut(
        melt(0.03, egg([0.418, 0.415, -0.02], [0.038, 0.1 * f.ears, 0.076 * f.ears], [0, 0.6, -0.18]), egg([0.375, 0.36, -0.01], [0.026, 0.036, 0.03])),
        egg([0.452, 0.42, 0.004], [0.022, 0.062 * f.ears, 0.042 * f.ears], [0, 0.6, -0.18]),
        0.02,
      ),
    ),
    thin = (l.kid ? 0.047 : 0.055) * (z.s / H) * l.limb ** 0.6,
    neck = pill([0, -0.5, -0.07], [0, 0.22, -0.05], thin * 1.12, thin),
    // a button for a nose, on the skin wherever that is
    tipOf = ahead(round, 0, 0.335),
    noseMass = melt(0.04, egg([0, 0.34, tipOf + 0.026], [0.05 * nose, 0.041, 0.048]), egg([0, 0.375, tipOf], [0.03 * nose, 0.04, 0.02]), twin(egg([0.044 * nose, 0.327, tipOf + 0.004], [0.027 * nose, 0.025, 0.029]))),
    // the mouth goes along with how far the skin is in front, and up at its corners
    dz = ahead(round, 0, MOUTH.y) - 0.353,
    curve = (g: Field): Field => (x, y, w) => g(x, y - 1.5 * x * x, w - dz),
    curl = (x: number) => MOUTH.y + 1.5 * x * x,
    upper = curve(twin(string([[0.0, 0.207, 0.345, 0.0125 * f.lips], [0.04, 0.209, 0.342, 0.0135 * f.lips], [0.08, 0.202, 0.323, 0.011 * f.lips], [W, 0.193, 0.292, 0.006]], 4))),
    lower = curve(twin(string([[0.0, 0.17, 0.342, 0.018 * f.lips], [0.044, 0.172, 0.334, 0.0165 * f.lips], [0.084, 0.182, 0.312, 0.011 * f.lips], [W, 0.191, 0.292, 0.005]], 4))),
    slit = curve(melt(0.01, both(egg([0, 0.1905, 0.32], [W * 1.05, 0.0165, 0.13]), box([0, 0.19, 0.36], [0.2, 0.2, 0.16], 0.01)), egg([0, 0.19, 0.225], [0.095, 0.055, 0.09]))),
    sockets = twin(egg([E.x, E.y + 0.004, 0.4], [0.118 * f.eye, 0.128 * f.eye, 0.13])),
    skin: Field = (x, y, w) => {
      let d = round(x, y, w)
      d = smin(d, neck(x, y, w), 0.06)
      d = -smin(-d, sockets(x, y, w), 0.035)
      d = smin(d, noseMass(x, y, w), 0.035)
      d = smin(d, smin(upper(x, y, w), lower(x, y, w), 0.012), 0.025)
      d = -smin(-d, slit(x, y, w), 0.008)
      return smin(d, ears(x, y, w), 0.035)
    },
    /** A string that lies on his skin, `lift` of its thickness outside. */
    onSkin = (l: readonly (readonly [number, number, number])[], lift: number) => string(l.map(([x, y, t]) => [x, y, ahead(round, x, y) + t * lift, t] as const), 5),
    // --- colours
    tone = hex(l.skin),
    deep = mixed(tone, hex('#7a2f22'), 0.42),
    blush = mixed(tone, hex('#d9573f'), 0.45),
    lip = mixed(tone, hex('#a8443c'), 0.38),
    hairC = hex(l.hairColour),
    beardAt = (x: number, y: number, w: number) => {
      // where a beard grows: jaw, chin and over the lip, and never on the lips
      const side = soft(y, 0.44, 0.3) * soft(w, -0.12, 0.02) * soft(Math.abs(x), 0.05, 0.16),
        chinny = soft(y, 0.17, 0.12) * soft(w, 0, 0.1) * soft(y, -0.08, 0.02),
        over = soft(Math.abs(y - 0.258), 0.035, 0.015) * soft(Math.abs(x), 0.15, 0.1) * soft(w, 0.2, 0.28)
      return l.beard === 'full' || l.beard === 'stubble' ? Math.max(side, chinny, over) : l.beard === 'goatee' ? Math.max(chinny * soft(Math.abs(x), 0.13, 0.07), over * 0.6) : 0
    },
    scalp0 = hairline(l),
    scalp = (x: number, y: number, w: number) => scalp0(...small(x, y, w)),
    skinColour = (x: number, y: number, w: number): Colour => {
      const a = Math.abs(x),
        warm =
          0.6 * soft(Math.hypot(a - 0.235, (y - 0.275) * 1.2, w - 0.26), 0.13, 0.03) +
          0.5 * soft(Math.hypot(x, y - 0.335, w - tipOf - 0.045), 0.085, 0.03) +
          0.5 * soft(Math.hypot(a - 0.43, y - 0.42, w), 0.09, 0.04)
      let col = mixed(tone, blush, 0.5 * clamp(warm))
      // a plaster over his nose, from one cheek to the other
      if (l.extras.includes('nose-plaster') && w > 0.1 && Math.abs(y - 0.372 - 0.1 * x) < 0.026 && a < 0.105) return mixed(hex('#f0d2aa'), hex('#dcb084'), soft(a, 0.04, 0.034) * 0.55)
      const onLip = Math.min(upper(x, y, w), lower(x, y, w))
      col = mixed(col, lip, soft(onLip, 0.003, -0.002) * soft(w, 0.24 + dz, 0.29 + dz))
      // the line between his lips, and inside the mouth
      col = mixed(col, [0.3, 0.1, 0.08], 0.85 * soft(slit(x, y, w), 0.0045, 0.001) * soft(w, 0.24 + dz, 0.27 + dz))
      if (slit(x, y, w) < 0.006 && w < 0.325 + dz) col = mixed(col, [0.26, 0.07, 0.07], soft(w, 0.33 + dz, 0.3 + dz))
      const b = beardAt(x, y, w) * (l.beard === 'stubble' ? 0.42 : 0.75) * soft(onLip, 0.004, 0.014)
      col = mixed(col, mixed(hairC, tone, 0.12), b * (0.75 + 0.25 * noise(x * 60, y * 60, w * 60)))
      const h = scalp(x, y, w)
      if (h > 0) col = mixed(col, mixed(hairC, tone, 0.32 * soft(small(x, y, w)[1], 0.66, 0.42)), h)
      return col
    },
    jawed = (x: number, y: number, w: number) => {
      const line = curl(x),
        below = soft(y, line + 0.012, line - 0.012),
        wide = soft(Math.abs(x), 0.16, W * 0.96),
        mouth = lerp(soft(y, 0.4, 0.06), below, wide * soft(w, 0.05, 0.2))
      return mouth * soft(w, -0.14, 0.1) * soft(y, -0.2, 0.0)
    },
    skinWeights = (x: number, y: number, w: number): [Bone, number][] => {
      const j = jawed(x, y, w),
        c = soft(Math.hypot(Math.abs(x) - W, (y - MOUTH.y) * 1.1, (w - 0.3 - dz) * 0.8), 0.095, 0.01) * 0.92,
        up = soft(Math.hypot(x * 0.8, (y - 0.23) * 1.5, w - 0.35 - dz), 0.1, 0.02) * (1 - j) * 0.8,
        rest = 1 - c,
        n = soft(y - w * 0.35, 0.02, -0.28)
      if (n > 0) return [['neck', n * 0.8 * (1 - soft(y, -0.3, -0.48))], ['chest', soft(y, -0.3, -0.48)], ['head', (1 - n) * (1 - j)], ['jaw', (1 - n) * j]]
      return [[x > 0 ? 'cornerL' : 'cornerR', c], ['jaw', rest * j], ['lip', rest * up], ['head', rest * (1 - j) * (1 - up)]]
    }
  const out: Raw[] = [
    {
      ...{ name: 'skin', field: skin, colour: skinColour, weights: skinWeights, net: 0.0125, many: 2900 },
      bounds: [[-0.5, -0.46, -0.52], [0.5, 1.06, 0.56]],
      fine: (x, y, w) => 0.002 * beardAt(x, y, w) * noise(x * 90, y * 45, w * 90),
      sharp: (_x, y, w) => (y < 0 ? 0.5 : w > 0 ? 2.7 : 0.8),
      worth: (x, y, w) => (Math.hypot(x, (y - 0.2) * 1.2, w - 0.32) < 0.15 ? 9 : Math.hypot(Math.abs(x) - E.x, y - E.y, w - 0.28) < 0.14 ? 6 : w > 0.05 && y > 0.05 ? 3 : 0.8),
      dark: 0.28,
      tint: [0.72, 0.46, 0.4],
    },
    {
      ...{ name: 'eyes', net: 0.012, many: 560, sharp: 3, dark: 0.35, tint: [0.7, 0.62, 0.66] },
      field: twin(ball([E.x, E.y, E.z], E.r)),
      bounds: [[-0.32, 0.27, 0.1], [0.32, 0.58, 0.42]],
      colour(x, y, w) {
        const a = Math.abs(x) - E.x,
          r = Math.hypot(a, y - E.y) / E.r,
          front = w > E.z,
          col: Colour = [0.985, 0.975, 0.95]
        if (!front) return col
        const iris = 0.63,
          brown = mixed(hex('#3b2015'), hex('#9a5c2c'), soft((y - E.y) / E.r, 0.15, -0.5))
        let q = mixed(col, hex('#1c0f0b'), soft(r, iris + 0.05, iris - 0.01))
        q = mixed(q, brown, soft(r, iris - 0.04, iris - 0.14))
        q = mixed(q, [0.03, 0.02, 0.02], soft(r, 0.4, 0.35))
        // the light in his eyes is on the same side in both
        const s = Math.hypot(x - Math.sign(x) * E.x - 0.032 * f.eye, y - E.y - 0.036 * f.eye) / E.r,
          t = Math.hypot(x - Math.sign(x) * E.x + 0.028 * f.eye, y - E.y + 0.026 * f.eye) / E.r
        q = mixed(q, [1, 1, 1], soft(s, 0.23, 0.18))
        return mixed(q, [0.9, 0.85, 0.8], 0.5 * soft(t, 0.11, 0.05))
      },
      weights: (x) => [[x > 0 ? 'gazeL' : 'gazeR', 1]],
    },
    ...(['lid', 'under'] as const).map((name): Raw => {
      const up = name === 'lid' ? 1 : -1,
        thick = up > 0 ? 0.013 : 0.0125
      return {
        ...{ name, net: 0.0072, many: up > 0 ? 560 : 380, sharp: 1.8, dark: 0.2, tint: [0.62, 0.4, 0.4] as Colour },
        // a cap over the eye that ends in its middle, a little arched
        field: twin((x, y, w) => {
          const [u, v] = [x - E.x, (y - E.y) * up],
            d = Math.hypot(u, v, w - E.z),
            rim = v - 0.012 + 0.16 * u * u * 10 - 0.06 * up * f.tilt * u * 8
          return d > E.r + 0.06 ? d - E.r - 0.03 : -smin(-(Math.abs(d - E.r - thick * 0.5 - (up > 0 ? 0.0055 : 0.0025)) - thick * 0.5), rim, 0.012)
        }),
        bounds: [[-0.35, 0.24, 0.08], [0.35, 0.62, 0.46]],
        colour(x, y, w) {
          const u = Math.abs(x) - E.x,
            v = (y - E.y) * up - 0.012 + 1.6 * u * u - 0.48 * up * f.tilt * u,
            base = mixed(tone, deep, up > 0 ? 0.22 : 0.1),
            lash = soft(v, up > 0 ? 0.03 : 0.009, up > 0 ? 0.016 : 0.002) * soft(w, E.z + 0.0, E.z + 0.03)
          return mixed(base, hex('#1a0d0a'), lash * (up > 0 ? 0.96 : 0.25))
        },
        weights: (x) => [[`${name}${x > 0 ? 'L' : 'R'}` as Bone, 1]],
      }
    }),
    {
      ...{ name: 'brows', net: 0.0085, many: 640, sharp: 1.8, dark: 0.3 },
      field: twin(
        onSkin([[0.075, 0.622, 0.017 * f.brow], [0.13, 0.642 + 0.02 * f.arch, 0.022 * f.brow], [0.2, 0.642 + 0.032 * f.arch, 0.018 * f.brow], [0.262, 0.608 + 0.02 * f.arch, 0.007 * f.brow]], 0.2),
      ),
      bounds: [[-0.33, 0.52, 0.1], [0.33, 0.76, 0.46]],
      fine: (x, y, w) => 0.0015 * Math.sin((y * 2.2 - Math.abs(x) * 1.1) * 190 + 2 * noise(x * 30, y * 30, w * 30)),
      colour: (x, y, w) => mixed(hairC, mixed(hairC, tone, 0.35), 0.35 + 0.35 * noise(x * 40, y * 90, w * 40)),
      weights: (x) => [[x > 0 ? 'browL' : 'browR', 1]],
    },
    {
      ...{ name: 'teeth', net: 0.009, many: 420, sharp: 1.2, dark: 0.12 },
      field: curve(melt(
        0,
        cut(egg([0, 0.217, 0.215], [0.092, 0.027, 0.108]), egg([0, 0.206, 0.19], [0.07, 0.03, 0.09])),
        cut(egg([0, 0.156, 0.205], [0.082, 0.018, 0.1]), egg([0, 0.164, 0.18], [0.062, 0.03, 0.084])),
        egg([0, 0.146, 0.2], [0.055, 0.014, 0.08]),
      )),
      bounds: [[-0.12, 0.1, 0.08], [0.12, 0.3, 0.42]],
      colour: (x, y, w) => (y < 0.165 && curve(egg([0, 0.146, 0.2], [0.055, 0.014, 0.08]))(x, y, w) < 0.003 ? [0.78, 0.36, 0.34] : [0.97, 0.94, 0.88]),
      weights: (_x, y) => [[y > 0.187 ? 'head' : 'jaw', 1]],
    },
    ...hairParts(l, c).map(larger),
  ]
  if (l.moustache) {
    const m = l.moustache
    out.push({
      ...{ name: 'moustache', net: 0.0095, many: 700, sharp: 1.8, dark: 0.4 },
      field: twin(onSkin([[0.0, 0.262, 0.016 * m], [0.05, 0.262, 0.026 * m], [0.112, 0.245, 0.022 * m], [0.16, 0.215, 0.007 * m]], 0.6)),
      bounds: [[-0.22, 0.13, 0.14], [0.22, 0.33, 0.46]],
      fine: (x, y, w) => 0.004 * Math.sin((Math.abs(x) * 0.8 + y * 0.6) * 260 + 2 * noise(x * 30, y * 30, w * 30)),
      colour: (x, y, w) => mixed(hairC, mixed(hairC, tone, 0.3), 0.3 + 0.3 * noise(x * 80, y * 40, w * 40)),
      weights: (x) => {
        const s = soft(Math.abs(x), 0.05, 0.13) * 0.6
        return [['lip', 1 - s], [x > 0 ? 'cornerL' : 'cornerR', s]]
      },
    })
  }
  return out.map((p) => placed(p, z))
}
/** From shares of a head to metres, and to where his head is. */
function placed(p: Raw, z: Sizes): Clay {
  const { head: H, chin } = z,
    wrap = (f: Field): Field => (x, y, w) => f(x / H, (y - chin) / H, w / H) * H,
    plain = <T>(f: (x: number, y: number, z: number) => T) => (x: number, y: number, w: number) => f(x / H, (y - chin) / H, w / H),
    put = (v: readonly [number, number, number]) => [v[0] * H, chin + v[1] * H, v[2] * H] as const
  return {
    ...p,
    field: wrap(p.field),
    fine: p.fine && wrap(p.fine),
    worth: p.worth && plain(p.worth),
    sharp: typeof p.sharp === 'function' ? plain(p.sharp) : p.sharp,
    colour: (x, y, w, n) => p.colour(x / H, (y - chin) / H, w / H, n),
    weights: (x, y, w) => p.weights(x / H, (y - chin) / H, w / H).map(([b, s]) => [nr[b], s] as [number, number]),
    bounds: [put(p.bounds[0]), put(p.bounds[1])],
    net: p.net * H,
  }
}
/** The lower edge of his hair around the head, as a height for each direction: high over the forehead, down before the ears, low behind. */
const edge = (x: number, w: number, high: number) => {
  const a = Math.atan2(Math.abs(x), w)
  // 0 = in front, pi = behind
  const l = [[0, high], [0.55, high - 0.005], [0.95, high - 0.06], [1.22, 0.56], [1.4, 0.47], [1.62, 0.47], [1.82, 0.57], [2.1, 0.44], [2.5, 0.27], [3.2, 0.23]]
  let i = 0
  while (i < l.length - 2 && l[i + 1][0] < a) i++
  return lerp(l[i][1], l[i + 1][1], soft((a - l[i][0]) / (l[i + 1][0] - l[i][0])))
}
const HIGH: Partial<Record<Look['hair'], number>> = { bald: 0.99, parted: 0.77, shaggy: 0.79, curly: 0.75, fringe: 0.76 }
/** How much the skin itself is coloured like hair, so no light spot shines through at the edge. */
function hairline(l: Look) {
  const high = (HIGH[l.hair] ?? 0.775) + 0.03 * l.face.age
  return (x: number, y: number, w: number) => {
    if (y < 0.2) return 0
    const d = y - edge(x, w, high) + 0.012 * noise(x * 24, y * 24, w * 24)
    if (l.hair === 'bald') return 0.42 * soft(y - edge(x, w, 0.8), 0, 0.04)
    return soft(d, -0.004, 0.02) * (Math.abs(x) > 0.3 && w > -0.13 && y < 0.56 ? 0 : 0.95)
  }
}
/** Hair was made on a narrower skull than the round one of now: from this head to that one, and its parts back again. */
const NARROW = { x: 0.835, y: 0.89, z: 0.95, up: 0.111, back: -0.0315 }
const small = (x: number, y: number, w: number): [number, number, number] => [x * NARROW.x, y * NARROW.y + NARROW.up, w * NARROW.z + NARROW.back]
function larger(p: Raw): Raw {
  const plain = <T>(f: (x: number, y: number, z: number) => T) => (x: number, y: number, w: number) => f(...small(x, y, w)),
    put = ([x, y, w]: readonly [number, number, number]) => [x / NARROW.x, (y - NARROW.up) / NARROW.y, (w - NARROW.back) / NARROW.z] as const
  return {
    ...p,
    ...{ field: plain(p.field), fine: p.fine && plain(p.fine), worth: p.worth && plain(p.worth), weights: plain(p.weights) },
    sharp: typeof p.sharp === 'function' ? plain(p.sharp) : p.sharp,
    colour: (x, y, w, n) => p.colour(...small(x, y, w), n),
    bounds: [put(p.bounds[0]), put(p.bounds[1])],
    net: p.net * 1.08,
  }
}
function hairParts(l: Look, c: Paints): Raw[] {
  const { hair } = l,
    age = l.face.age,
    colour = hex(l.hairColour),
    tip = hex(l.tip ?? l.hairColour),
    high = (HIGH[hair] ?? 0.775) + 0.03 * age,
    skull = melt(0.16, egg([0, 0.645, -0.06], [0.335, 0.355, 0.4]), egg([0, 0.43, 0.0], [0.288, 0.35, 0.28])),
    /** A cover over the skull, `thick` at each place, down to the hairline. */
    cover = (thick: (x: number, y: number, w: number) => number, hi = high, rag = 0.012): Field => (x, y, w) => {
      const d = skull(x, y, w) - thick(x, y, w),
        low = edge(x, w, hi) - y + rag * noise(x * 16, y * 16, w * 16)
      return -smin(-d, -low * 0.75, 0.03)
    },
    strands = (deep: number, along: (x: number, y: number, w: number) => number): Field => (x, y, w) => deep * Math.sin(along(x, y, w) + 2.4 * noise(x * 9, y * 9, w * 9)) + deep * 0.5 * noise(x * 60, y * 60, w * 60),
    shade = (x: number, y: number, w: number, light = 0.1): Colour => mixed(colour, [0.42, 0.28, 0.2], light + 0.1 * noise(x * 30, y * 12, w * 30)),
    BOX: Bounds = [[-0.55, 0.1, -0.68], [0.55, 1.4, 0.55]],
    base = { name: 'hair', net: 0.0145, many: 1500, sharp: 0.85, dark: 0.55, bounds: BOX, tint: [0.4, 0.34, 0.36] as Colour },
    plain = (): [Bone, number][] => [['head', 1]],
    waving = (x: number, y: number, w: number): [Bone, number][] => {
      // only what stands up moves: what lies on the head stays there
      const k = soft(y + 0.2 * w, 1.0, 1.24)
      return [['head', 1 - k], ['tuft', k]]
    },
    fade: Raw = {
      ...base,
      field: cover((x, y, w) => 0.012 + 0.03 * soft(y, 0.5, 0.86) + 0 * x * w),
      fine: (x, y, w) => 0.0026 * noise(x * 95, y * 95, w * 95),
      colour: (x, y, w) => mixed(mixed(colour, hex(l.skin), 0.32 * soft(y, 0.66, 0.42)), [0.42, 0.28, 0.2], 0.05 + 0.05 * noise(x * 60, y * 60, w * 60)),
      weights: plain,
      many: 1500,
    }
  if (hair === 'crew') return [fade]
  if (hair === 'bald') return []
  if (hair === 'tuft' || hair === 'mohawk') {
    const locks: Field[] = [],
      tall = hair === 'tuft' ? 1 : 0.85
    if (hair === 'tuft')
      for (let i = 0; i < 13; i++) {
        const row = Math.floor(i / 5),
          x = ((i % 5) - 2) * 0.078 + 0.012 * (row % 2 ? 3 : 0),
          h = (0.23 - 0.05 * row - 0.5 * Math.abs(x) * 0.6 + 0.05 * dice(i + 3)) * tall,
          w = 0.2 - 0.13 * row,
          y = 0.92 + 0.03 * row - 0.5 * x * x * 3
        // up from the forehead, and over to the back
        locks.push(string([[x * 0.95, y - 0.09, w, 0.05], [x * 1.05, y + h * 0.5, w + 0.075, 0.052], [x * 1.12 + 0.012, y + h * 0.95, w + 0.02, 0.036], [x * 1.15 + 0.03, y + h * 1.1, w - 0.09, 0.006]], 5))
      }
    else
      for (let i = 0; i < 9; i++) {
        const a = -0.35 + (i / 8) * 2.1,
          [w, y] = [0.36 * Math.cos(a + 0.25) - 0.06, 0.64 + 0.35 * Math.sin(a + 0.55) + 0.02],
          h = 0.16 + 0.05 * dice(i)
        for (const x of [-0.035, 0.035]) locks.push(string([[x, y - 0.03, w, 0.055], [x * 0.8, y + h * 0.6, w * 1.12 - 0.02, 0.045], [x * 0.3, y + h * 1.05, w * 1.2 - 0.07, 0.006]], 5))
      }
    const top = melt(0.022, ...locks)
    return [
      {
        ...base,
        many: 2700,
        field: melt(0.035, fade.field, top),
        fine: strands(0.0034, (x, y, w) => x * 150 + w * 30 + y * 6),
        colour: (x, y, w) => mixed(y < 0.86 ? fade.colour(x, y, w, []) : shade(x, y, w), tip, soft(y, 1.0, 1.17) * (l.tip ? 0.85 : 0.15)),
        weights: waving,
      },
    ]
  }
  if (hair === 'curly') {
    const curls: Field[] = []
    // points spread evenly over the head, a curl on each
    for (let i = 0; i < 210; i++) {
      const t = (i + 0.5) / 210,
        v = 1 - 1.35 * t,
        a = i * 2.39996,
        r = Math.sqrt(Math.max(0, 1 - v * v)),
        [x, y, w] = [r * Math.sin(a) * 0.35, 0.68 + v * 0.5, r * Math.cos(a) * 0.4 - 0.06]
      if (y < edge(x, w, high) + 0.035) continue
      const big = 1 + 0.1 * dice(i)
      curls.push(ball([x * big, y + 0.02 + 0.03 * dice(i + 7), w * big], 0.056 + 0.022 * dice(i + 31)))
    }
    return [
      {
        ...base,
        ...{ many: 3000, net: 0.0155 },
        field: melt(0.02, cover((x, y) => 0.012 + 0.13 * soft(y, 0.55, 0.95) + 0 * x), ...curls),
        fine: (x, y, w) => 0.006 * noise(x * 38, y * 38, w * 38) + 0.004 * noise(x * 75, y * 75, w * 75),
        colour: (x, y, w) => shade(x, y, w, 0.06 + 0.1 * Math.max(0, noise(x * 22, y * 22, w * 22))),
        weights: plain,
      },
    ]
  }
  if (hair === 'peci') {
    const lie = (y: number, w: number) => y - 0.885 - 0.1 * w,
      cap: Field = (x, y, w) => {
        const k = Math.hypot(x / 0.352, (w + 0.055) / 0.418) - 1 + 0.16 * lie(y, w),
          [a, b] = [k * 0.352 + 0.02, Math.abs(lie(y, w)) - 0.125]
        return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.02
      }
    return [
      { ...fade, many: 900, field: both(fade.field, (x, y, w) => lie(y, w) - 0.02 + 0 * x, 0.01) },
      { ...base, ...{ name: 'cap', many: 700, sharp: 0.9, dark: 0.4, field: cap, weights: plain }, fine: (x, y, w) => 0.0012 * noise(x * 120, y * 120, w * 120), colour: (_x, y, w) => mixed(hex('#23212a'), hex('#3a3644'), soft(lie(y, w), 0.1, 0.135) + 0.6 * soft(Math.abs(lie(y, w) + 0.085), 0.012, 0.006)) },
    ]
  }
  if (hair === 'cap') {
    const crown = both(
        egg([0, 0.62, -0.05], [0.39, 0.44, 0.45]),
        (x, y, w) => 0.62 - y + 0.1 * w - 0.02 + 0 * x,
        0.03,
      ),
      // turned round: the peak is behind, and in front is the hole with its strap
      peak = both(egg([0, 0.55, -0.5], [0.27, 0.05, 0.27]), (x, y, w) => w + 0.32 + 0 * x * y, 0.02),
      hole = egg([0, 0.655, 0.42], [0.12, 0.075, 0.16]),
      strap = both(grow(egg([0, 0.62, -0.05], [0.385, 0.43, 0.445]), 0.004), box([0, 0.632, 0.35], [0.15, 0.022, 0.2], 0.008), 0.004)
    return [
      { ...fade, many: 700, field: both(fade.field, (x, y, w) => y - 0.66 - 0.1 * w + 0 * x, 0.01) },
      {
        ...base,
        ...{ name: 'cap', many: 1700, field: melt(0.012, cut(crown, hole, 0.012), peak, strap), weights: plain },
        fine: (x, y, w) => {
          const a = Math.atan2(x, w + 0.05),
            seam = Math.abs(((a / (Math.PI / 3) + 0.5) % 1 + 1) % 1 - 0.5)
          return 0.0012 * Math.sin(x * 420) * Math.sin(y * 420) - (w > -0.42 ? 0.007 * soft(seam, 0.03, 0.0) : 0)
        },
        colour: (_x, y, w) => (Math.abs(y - (0.64 + 0.1 * w)) < 0.02 && w > -0.4 ? c.trim : w < -0.44 && y < 0.62 ? mixed(c.pants, [0, 0, 0], 0.15) : c.pants),
        tint: [0.45, 0.42, 0.5],
      },
    ]
  }
  if (hair === 'shaggy') {
    const falls: Field[] = []
    for (let i = 0; i < 17; i++) {
      const a = 1.25 + (i / 16) * (2 * Math.PI - 2.5),
        [x, w] = [Math.sin(a), Math.cos(a)],
        long = 0.05 + 0.07 * dice(i)
      falls.push(string([[x * 0.3, 0.8, w * 0.36 - 0.06, 0.07], [x * 0.37, 0.5, w * 0.42 - 0.06, 0.062], [x * 0.35, 0.22, w * 0.4 - 0.08, 0.052], [x * 0.38, long, w * 0.45 - 0.1, 0.012]], 5))
    }
    return [
      {
        ...base,
        ...{ many: 2700, bounds: [[-0.55, -0.1, -0.7], [0.55, 1.15, 0.55]] as Bounds },
        field: melt(0.03, cover((x, y) => 0.03 + 0.045 * soft(y, 0.5, 0.9) + 0.012 * Math.sin(x * 60)), ...falls),
        fine: strands(0.004, (x, y, w) => Math.atan2(x, w + 0.06) * 62 + y * 4),
        colour: (x, y, w) => shade(x, y, w, 0.12),
        weights: (_x, y) => [['head', soft(y, 0.0, 0.4)], ['hair', 1 - soft(y, 0.0, 0.4)]],
      },
    ]
  }
  if (hair === 'bandana') {
    const band = both(grow(skull, 0.05), (x, y, w) => Math.abs(y - 0.73 + 0.16 * (0.3 - w) * 0.5 + 0 * x) - 0.05, 0.02),
      knot = melt(0.02, ball([0, 0.6, -0.5], 0.05), string([[0, 0.6, -0.5, 0.03], [0.06, 0.45, -0.56, 0.035], [0.1, 0.32, -0.55, 0.012]], 5), string([[0, 0.6, -0.5, 0.03], [-0.05, 0.48, -0.57, 0.03], [-0.07, 0.38, -0.58, 0.01]], 5)),
      shag = cover((x, y, w) => 0.03 + 0.07 * soft(y, 0.6, 0.95) + 0.018 * noise(x * 11, y * 11, w * 11))
    return [
      { ...base, field: shag, many: 1700, fine: strands(0.004, (x, y, w) => x * 80 + w * 60 + y * 40), colour: (x, y, w) => shade(x, y, w), weights: plain },
      {
        ...base,
        ...{ name: 'band', many: 1000, field: melt(0.01, band, knot), weights: plain },
        fine: (x, y, w) => 0.003 * Math.sin(y * 170 + 3 * noise(x * 8, y * 8, w * 8)),
        colour: () => c.trim,
      },
    ]
  }
  // combed: a parting on one side, or a fringe
  const fringe: Field[] = []
  if (hair === 'parted')
    for (let i = 0; i < 11; i++) {
      const w = 0.27 - i * 0.055,
        up = 0.05 * (1 - i / 14)
      fringe.push(string([[0.16, 0.88 - i * 0.002, w - 0.02, 0.035], [0.05, 0.985 + up - 0.02, w, 0.055], [-0.14, 0.95 + up * 0.6, w * 0.95, 0.058], [-0.29, 0.79, w * 0.8 - 0.02, 0.034], [-0.335, 0.66, w * 0.7 - 0.04, 0.01]], 5))
    }
  else
    for (let i = 0; i < 12; i++) {
      const x = -0.27 + i * 0.049,
        d = 0.05 * dice(i + 5)
      fringe.push(string([[x * 0.4, 0.99, -0.06, 0.06], [x * 0.85, 0.95, 0.19, 0.056], [x * 1.05, 0.8, 0.315 - x * x * 1.2, 0.04], [x * 1.12 + 0.02, 0.69 - d, 0.335 - x * x * 1.9, 0.008]], 5))
    }
  return [
    {
      ...base,
      ...{ many: 2500, weights: plain },
      field: melt(0.028, cover((x, y) => 0.014 + 0.035 * soft(y, 0.5, 0.8) + 0 * x), ...fringe),
      fine: strands(0.0036, hair === 'parted' ? (x, y, w) => w * 170 + 10 * y + 0 * x : (x, y, w) => x * 160 + 0 * y * w),
      colour: (x, y, w) => (mixed(shade(x, y, w), [0.62, 0.58, 0.56], age > 0.7 ? 0.3 * soft(y, 0.72, 0.6) * soft(w, -0.25, 0) : 0)),
    },
  ]
}
