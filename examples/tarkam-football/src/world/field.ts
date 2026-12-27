/** The place: a field of beaten earth in the middle of a village, late in the afternoon. What stands there was made by sculpt/, where it stands is in layout.ts. */
import { model, picture } from 'backlot'
import * as THREE from 'three'
import { Crowd } from './crowd'
import { LAYOUT, SHADE, WIRES } from './layout'
import { lively } from './surface'
import { dice, FIELD } from './values'

const DIR = '/assets/village',
  things = new Map<string, THREE.Mesh>(),
  soils: Record<'earth' | 'earth-bumps' | 'shadows', THREE.Texture | null> = { earth: null, 'earth-bumps': null, shadows: null }
let asked: Promise<unknown> | null = null
/** Reads everything that stands around the field, once. */
export function village() {
  asked ??= Promise.all([
    ...[...new Set(LAYOUT.map((p) => p[0]))].map(async (what) => {
      const g = await model(`${DIR}/${what}.glb`)
      g.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return
        things.set(what, o as THREE.Mesh)
        if (what.startsWith('neighbour')) lively((o as THREE.Mesh).material as THREE.Material)
      })
    }),
    ...(Object.keys(soils) as (keyof typeof soils)[]).map(async (n) => {
      soils[n] = await picture(`${DIR}/${n}.png`)
    }),
  ])
  return asked
}
const { smoothstep } = THREE.MathUtils
/** Soft spots from 0 to 1, as big as `size`, without a direction. */
function spots(x: number, z: number, size: number) {
  const [u, v] = [x / size, z / size],
    [i, j] = [Math.floor(u), Math.floor(v)],
    [f, g] = [u - i, v - j].map((k) => k * k * (3 - 2 * k)),
    at = (p: number, q: number) => dice((i + p) * 57 + (j + q) * 131 + size)
  return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g
}
/** A net of squares, fine where they play and wide far away. The shadows of the village lie on the same net. */
function earth() {
  const many = 110,
    at: number[] = [],
    tint: number[] = [],
    uv: number[] = [],
    shade: number[] = [],
    sides: number[] = [],
    [bare, worn, grass] = [FIELD.earth, FIELD.worn, FIELD.grass].map((c) => new THREE.Color(c)),
    c = new THREE.Color(),
    far = (i: number) => {
      const k = (i / many) * 2 - 1
      return 30 * k + 65 * k ** 5
    }
  for (let i = 0; i <= many; i++)
    for (let j = 0; j <= many; j++) {
      const [x, z] = [far(j), far(i)],
        soft = spots(x, z, 3.1) * 0.6 + spots(x + 40, z, 1.2) * 0.4,
        // most feet go through the middle and in front of the goals
        feet = Math.max(1 - Math.hypot(x / 7, z / 9), 1 - Math.hypot(x / 4, (Math.abs(z) - 10) / 3.4), 0),
        // green begins beside the field, in patches
        out = Math.max(Math.abs(x) - 9, Math.abs(z) - 11.6),
        green = smoothstep(out + (spots(x, z, 2.3) - 0.62) * 5 + (spots(x, z, 0.9) - 0.5) * 2, 0.4, 2.6) * smoothstep(spots(x + 90, z, 4.6), 0.18, 0.5)
      at.push(x, 0, z)
      uv.push(x / 4, -z / 4)
      shade.push(x / SHADE + 0.5, 0.5 - z / SHADE)
      c.copy(bare)
        .lerp(worn, Math.min(1, soft * 0.75 + feet * 0.7))
        .lerp(grass, green * 0.85)
        .multiplyScalar(0.94 + spots(x, z + 70, 1.7) * 0.12)
      tint.push(c.r, c.g, c.b)
      const p = i * (many + 1) + j,
        q = p + many + 1
      if (i < many && j < many) sides.push(p, q, p + 1, p + 1, q, q + 1)
    }
  const set = (g: THREE.BufferGeometry, n: string, l: number[], wide: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(l, wide)),
    g = new THREE.BufferGeometry(),
    over = new THREE.BufferGeometry()
  set(g, 'position', at, 3)
  set(g, 'color', tint, 3)
  set(g, 'uv', uv, 2)
  set(over, 'position', at, 3)
  set(over, 'uv', shade, 2)
  // beyond the picture there are no shadows
  over.setIndex(sides.filter((_, i) => {
    const t = i - (i % 3)
    return [0, 1, 2].every((k) => Math.max(Math.abs(at[sides[t + k] * 3]), Math.abs(at[sides[t + k] * 3 + 2])) < SHADE / 2)
  }))
  g.setIndex(sides)
  g.computeVertexNormals()
  over.computeVertexNormals()
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: soils.earth, normalMap: soils['earth-bumps'] })),
    shadows = new THREE.Mesh(over, new THREE.MeshBasicMaterial({ map: soils.shadows, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
  shadows.name = 'baked'
  shadows.position.y = 0.003
  shadows.renderOrder = 1
  ground.receiveShadow = true
  return [ground, shadows]
}
/** Lines strewn by hand with chalk: one long uneven band, that gets thin and stops where most feet go. */
function chalk() {
  const at: number[] = [],
    // chance that changes softly along a line
    slow = (n: number, seed: number) => {
      const i = Math.floor(n),
        k = n - i
      return dice(seed + i) + (dice(seed + i + 1) - dice(seed + i)) * k * k * (3 - 2 * k)
    },
    strew = (where: (k: number) => readonly [x: number, z: number], far: number, seed: number) => {
      const many = Math.round(far / 0.09),
        edge = (i: number) => {
          const k = i / many,
            [x, z] = where(k),
            [x1, z1] = where(k + 1e-3),
            a = Math.atan2(z1 - z, x1 - x),
            d = k * far,
            worn = Math.max(0, Math.min(1, (slow(d * 0.9, seed) - 0.14) * 5)),
            w = (side: number) => side * worn * (0.026 + 0.022 * slow(d * 5, seed + 70 * side) + 0.012 * dice(seed + i * 1.7 + side))
          return [w(1), w(-1)].map((q) => [x - Math.sin(a) * q, 0.006, z + Math.cos(a) * q])
        }
      let [p, q] = edge(0)
      for (let i = 1; i <= many; i++) {
        const [u, v] = edge(i)
        at.push(...p, ...u, ...q, ...u, ...v, ...q)
        ;[p, q] = [u, v]
        // crumbs that fell beside it
        if (dice(seed + i * 3.1) > 0.62) {
          const [x, z] = where(i / many),
            r = 0.006 + 0.009 * dice(seed + i),
            [a, b] = [x + (dice(seed + i * 1.3) - 0.5) * 0.24, z + (dice(seed + i * 2.3) - 0.5) * 0.24]
          at.push(a - r, 0.006, b - r * 0.6, a, 0.006, b + r, a + r, 0.006, b - r * 0.4)
        }
      }
    },
    line = (x0: number, z0: number, x1: number, z1: number, seed: number) => strew((k) => [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k], Math.hypot(x1 - x0, z1 - z0), seed)
  for (const z of [-11.5, 11.5]) line(-9, z, 9, z, 140 + z)
  for (const x of [-9, 9]) line(x, -11.5, x, 11.5, 400 + x)
  line(-9, 0, 9, 0, 600)
  for (const s of [1, -1]) {
    line(-3.4, -8.4 * s, 3.4, -8.4 * s, 810 + s)
    for (const x of [-3.4, 3.4]) line(x, -11.5 * s, x, -8.4 * s, 960 + x + s * 20)
  }
  strew((k) => [Math.cos(k * Math.PI * 2) * 2.3, Math.sin(k * Math.PI * 2) * 2.3], 14.45, 1100)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: FIELD.chalk, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false }))
  m.receiveShadow = true
  m.renderOrder = 2
  return m
}
const threads = (at: number[], color: string, opacity: number) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
}
/** The old nets of both goals. */
function nets() {
  const [w, h, deep] = [1.75, 1.95, 0.9],
    at: number[] = []
  for (const [z, to] of [[-11.5, 1], [11.5, -1]]) {
    const put = (x: number, k: number) => [x, h * (1 - k), z - to * (deep * k + 0.1 * Math.sin(k * Math.PI) + 0.05 * Math.sin(x * 2.2) * Math.sin(k * Math.PI))],
      X = (i: number) => -w + (i / 18) * 2 * w
    for (let i = 0; i <= 18; i++) for (let j = 0; j < 12; j++) at.push(...put(X(i), j / 12), ...put(X(i), (j + 1) / 12))
    for (let j = 0; j <= 12; j++) for (let i = 0; i < 18; i++) at.push(...put(X(i), j / 12), ...put(X(i + 1), j / 12))
  }
  return threads(at, '#f3e2c0', 0.75)
}
function wires() {
  const at: number[] = []
  for (let i = 0; i + 1 < WIRES.length; i++)
    for (const off of [-0.6, 0, 0.6]) {
      const [[, x0, z0], [, x1, z1]] = [WIRES[i], WIRES[i + 1]],
        put = (k: number) => [x0 + off + (x1 - x0) * k, 6.44 - 2.2 * k * (1 - k), z0 + (z1 - z0) * k]
      for (let j = 0; j < 12; j++) at.push(...put(j / 12), ...put((j + 1) / 12))
    }
  return threads(at, '#4a3c38', 0.9)
}
/** The neighbours in their places. */
function neighbours(crowd: Crowd, reach = Infinity) {
  for (const [what, x, z, turn = 0, size = 1] of LAYOUT) {
    const from = things.get(what)
    if (from && what.startsWith('neighbour') && Math.hypot(x, z) <= reach) crowd.put(what, from, x, z, turn, size)
  }
  return crowd.object
}
function stand(reach = Infinity) {
  const by = new Map<string, THREE.Matrix4[]>(),
    up = new THREE.Vector3(0, 1, 0)
  for (const [what, x, z, turn = 0, size = 1] of LAYOUT) {
    if (Math.hypot(x, z) > reach || what.startsWith('neighbour')) continue
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size))
    by.set(what, [...(by.get(what) ?? []), m])
  }
  return [...by].flatMap(([what, l]) => {
    const from = things.get(what)
    if (!from) return []
    const m = new THREE.InstancedMesh(from.geometry, from.material, l.length)
    l.forEach((q, i) => m.setMatrixAt(i, q))
    m.name = what
    // their shadows are in the picture on the ground already
    m.castShadow = false
    m.receiveShadow = true
    return [m]
  })
}
/** All of it. It shows up as soon as the files are read. */
export function field() {
  const object = new THREE.Group(),
    crowd = new Crowd(),
    /** The earth and the shadows on it, as soon as they are there. */ ground: { earth?: THREE.Mesh; shadows?: THREE.Mesh } = {}
  // whoever measures what is shown means the players, and not the hills behind
  object.userData.lens = false
  object.add(chalk(), nets(), wires(), hills())
  const fill = () => {
    ;[ground.earth, ground.shadows] = earth()
    object.add(ground.earth, ground.shadows, ...stand(), neighbours(crowd))
  }
  if (soils.shadows && things.size) fill()
  else void village().then(fill)
  return { object, crowd, ground }
}
/** The whole place as a small model that leans towards whoever looks at it: a map. Read `village` before. `round` = how far the earth goes, `turn` = which side is in front. */
export function map(round = 30.5, turn = 0) {
  const object = new THREE.Group(),
    [ground, shadows] = earth(),
    on = new THREE.Group(),
    crowd = new Crowd(),
    plate = new THREE.Group()
  plate.rotation.x = 0.62
  on.rotation.y = turn
  // a round piece of earth, only as large as the village
  for (const m of [ground, shadows]) {
    const at = m.geometry.attributes.position
    for (let i = 0; i < at.count; i++) {
      const k = Math.min(1, round / Math.max(1, Math.hypot(at.getX(i), at.getZ(i))))
      at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k)
    }
  }
  on.add(ground, shadows, chalk(), nets(), ...stand(round - 2), neighbours(crowd, round - 2))
  if (round > 25) on.add(wires())
  object.add(plate.add(on))
  return { object, /** What stands on it goes in here. */ on, crowd, ground: { earth: ground, shadows } }
}
/** Soft and pale, so far away that the evening lies in between. */
function hills() {
  const g = new THREE.BufferGeometry(),
    at: number[] = [],
    seg = 90,
    top = (a: number) => 7 + 5 * Math.sin(a * 3 + 1) + 3 * Math.sin(a * 7) + 1.2 * Math.sin(a * 13 + 2)
  for (let i = 0; i < seg; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / seg) * Math.PI * 2),
      p = (q: number, y: number, r: number) => [Math.cos(q) * r, y, Math.sin(q) * r],
      [a0, a1, b0, b1] = [p(a, -2, 84), p(a, top(a), 100), p(b, -2, 84), p(b, top(b), 100)]
    at.push(...a0, ...b0, ...a1, ...b0, ...b1, ...a1)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.computeVertexNormals()
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: FIELD.hill, side: THREE.DoubleSide }))
}
