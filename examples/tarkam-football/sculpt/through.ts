/** Looks for what goes through something else while they move: `bun sculpt/through.ts [players] [--picture out.png]`. For every movement it says how much
    of what clothes and hair should cover can be seen from outside, and how deep hands and legs go into the rest of him. */
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { PLAYERS } from '../src/players'
import { type Bone, BONES, inverses } from '../src/world/body/bones'
import { type Move, MOVES, Player } from '../src/world/player'
import type { Field } from './field'
import { clayOf } from './player'
import { png } from './glb'

const args = process.argv.slice(2),
  shown = args.indexOf('--picture'),
  picture = shown < 0 ? '' : args.splice(shown, 2)[1],
  ids = args.length ? args : PLAYERS.flatMap((p) => [p.id, `${p.id}-daily`])
if (ids.length > 1) {
  // one program for each player
  const left = [...ids]
  await Promise.all(
    Array.from({ length: 7 }, async () => {
      for (let id = left.shift(); id; id = left.shift()) await Bun.spawn([process.execPath, import.meta.path, id, ...(picture ? ['--picture', picture.replace('.png', `-${id}.png`)] : [])], { stdout: 'inherit', stderr: 'inherit' }).exited
    }),
  )
  process.exit()
}
const id = ids[0],
  file = readFileSync(`${import.meta.dir}/../public/assets/players/${id}.glb`),
  long = file.readUInt32LE(12),
  g = JSON.parse(file.subarray(20, 20 + long).toString()),
  prim = g.meshes[0].primitives[0],
  raw = (n: number) => {
    const v = g.bufferViews[g.accessors[n].bufferView],
      from = file.byteOffset + 28 + long + (v.byteOffset ?? 0)
    return file.buffer.slice(from, from + v.byteLength)
  },
  at = new Float32Array(raw(prim.attributes.POSITION)),
  joints = new Uint8Array(raw(prim.attributes.JOINTS_0)),
  weights = new Float32Array(raw(prim.attributes.WEIGHTS_0)),
  sides = g.accessors[prim.indices].componentType === 5125 ? new Uint32Array(raw(prim.indices)) : new Uint16Array(raw(prim.indices)),
  many = at.length / 3,
  clay = clayOf(id).filter((q) => !/^(lid|under|brows|teeth|eyes|moustache)$/.test(q.name)),
  covers = clay.filter((q) => /^(shirt|pants|hair|cap|legs)$/.test(q.name)),
  // covered: deep inside something else, as he was made
  hidden = Uint8Array.from({ length: many }, (_, i) => {
    const p = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]] as const
    // cloth may slip a little: only what is well above its edge has to stay covered
    return +covers.some((q) => q.bounds[0].every((lo, k) => p[k] > lo && p[k] < q.bounds[1][k]) && q.field(...p) < -0.004 && (!/shirt|pants/.test(q.name) || q.field(p[0] * 1.12, p[1] - 0.045, p[2]) < 0))
  }),
  field = (names: RegExp): Field => {
    const l = clay.filter((q) => names.test(q.name)).map((q) => q.field)
    return (x, y, z) => Math.min(...l.map((f) => f(x, y, z)))
  },
  main = Array.from({ length: many }, (_, i) => BONES[joints[i * 4]]),
  group = (r: RegExp, step: number) => main.flatMap((b, i) => (r.test(b) && weights[i * 4] > 0.8 && !hidden[i] ? [i] : [])).filter((_, n) => n % step === 0),
  arms = group(/^(fore|hand|fist|tips|thumb)/, 7),
  shins = group(/^(shin|foot|toes)/, 9),
  [headField, torso, legs] = [field(/^(skin|hair|cap)$/), field(/^(shirt)$/), field(/^(legs|pants)$/)],
  S = Number(process.env.SIZE ?? 260),
  views = [0, 1.05, 2.1, 3.14, 4.19, 5.24],
  worst: { move: string; seen: number; view: number; t: number; at: Float32Array }[] = []

for (const [move] of MOVES) {
  const p = new Player(id.split('-')[0], move as Move),
    z = p.sizes,
    inv = inverses(z),
    made = inv.map((q) => q.clone().invert()),
    secs = Math.min(8.4, Player.long(id, move as Move) * (move === 'stand' ? 1.35 : 1)),
    out = new Float32Array(many * 3),
    deep: Record<string, [number, number, string]> = {},
    v = new THREE.Vector3(),
    note = (what: string, d: number, t: number, bone: string) => {
      if (d > (deep[what]?.[0] ?? 0.006)) deep[what] = [d, t, bone]
    }
  let seen = { n: 0, t: 0, view: 0, at: out }
  if (move === 'run' || move === 'sprint' || move === 'dribble') for (let i = 0; i < 90; i++) p.step(1 / 60)
  const from = move === 'run' || move === 'sprint' || move === 'dribble' ? 0.8 : secs
  for (let t = 0; t < from; t += 1 / 12) {
    for (let i = 0; i < 5; i++) p.step(1 / 60)
    p.object.updateMatrixWorld(true)
    const m = inv.map((q, i) => p.bone(BONES[i]).matrixWorld.clone().multiply(q)),
      back = Object.fromEntries(BONES.map((b, i) => [b, made[i].clone().multiply(p.bone(b).matrixWorld.clone().invert())])) as Record<Bone, THREE.Matrix4>
    for (let i = 0; i < many; i++) {
      let [x, y, w] = [0, 0, 0]
      for (let k = 0; k < 4; k++) {
        const s = weights[i * 4 + k]
        if (!s) continue
        const e = m[joints[i * 4 + k]].elements,
          [a, b, c] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]
        x += s * (e[0] * a + e[4] * b + e[8] * c + e[12])
        y += s * (e[1] * a + e[5] * b + e[9] * c + e[13])
        w += s * (e[2] * a + e[6] * b + e[10] * c + e[14])
      }
      out.set([x, y, w], i * 3)
    }
    // how deep hands and legs are in the rest of him, asked in the shape as it was made
    const inside = (i: number, b: Bone, f: Field, side = 0) => {
      v.fromArray(out, i * 3).applyMatrix4(back[b])
      return side && Math.sign(v.x) !== side ? -1 : -f(v.x, v.y, v.z)
    }
    for (const i of arms) {
      note('hand in head', inside(i, 'head', headField), t, main[i])
      note('hand in body', Math.min(inside(i, 'chest', torso), inside(i, 'spine', torso), inside(i, 'hips', torso)), t, main[i])
      for (const s of ['L', 'R'] as const) note('hand in leg', inside(i, `thigh${s}`, legs, s === 'L' ? 1 : -1), t, main[i])
    }
    for (const i of shins) {
      const o = main[i].endsWith('L') ? 'R' : 'L',
        side = o === 'L' ? 1 : -1
      for (const b of [`thigh${o}`, `shin${o}`] as Bone[]) {
        v.fromArray(out, i * 3).applyMatrix4(back[b])
        const knee = v.y - z.at.shinL[1]
        // each bone answers only for its own half
        if (b.startsWith('thigh') ? knee < 0.02 : knee > -0.02) continue
        note('leg in leg', inside(i, b, legs, side), t, main[i])
      }
    }
    // and from six sides: is there anything that should be covered?
    views.forEach((a, view) => {
      const n = look(out, a, null)
      if (n > seen.n) seen = { n, t, view, at: out.slice() }
    })
  }
  worst.push({ move, seen: seen.n, view: seen.view, t: seen.t, at: seen.at })
  const said = Object.entries(deep).map(([k, [d, t, b]]) => `${k} ${(d * 100).toFixed(1)} cm (${b}, ${t.toFixed(1)} s)`)
  console.log(`${id.padEnd(7)}${move.padEnd(8)} uncovered ${String(seen.n).padStart(4)}${seen.n ? ` (${seen.t.toFixed(1)} s, side ${seen.view})` : ''}  ${said.join(', ')}`)
}
if (picture) {
  const l = worst,
    W = S,
    rgb = new Uint8Array(W * l.length * S * 3).fill(150)
  l.forEach((q, n) => look(q.at, views[q.view], (x, y, c) => rgb.set(c, (y * W * l.length + n * W + x) * 3)))
  await Bun.write(picture, png(W * l.length, rgb, S))
}
/** How many points of a picture from this side show what should be covered. */
function look(p: Float32Array, a: number, paint: null | ((x: number, y: number, c: [number, number, number]) => void)) {
  const deep = new Float32Array(S * S).fill(-1e9),
    bad = new Uint8Array(S * S),
    [c, s] = [Math.cos(a), Math.sin(a)],
    k = S / 1.8,
    X = new Float32Array(many),
    Y = new Float32Array(many),
    Z = new Float32Array(many)
  for (let i = 0; i < many; i++) {
    const [x, y, w] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]
    X[i] = S / 2 + (c * x - s * w) * k
    Y[i] = (1.75 - y) * k
    Z[i] = s * x + c * w
  }
  for (let t = 0; t < sides.length; t += 3) {
    const [i, j, m] = [sides[t], sides[t + 1], sides[t + 2]],
      det = (X[j] - X[i]) * (Y[m] - Y[i]) - (X[m] - X[i]) * (Y[j] - Y[i])
    if (det >= 0) continue
    const cover = hidden[i] & hidden[j] & hidden[m],
      y1 = Math.min(S - 1, Math.max(Y[i], Y[j], Y[m])),
      x1 = Math.min(S - 1, Math.max(X[i], X[j], X[m]))
    for (let y = Math.max(0, Math.ceil(Math.min(Y[i], Y[j], Y[m]))); y <= y1; y++)
      for (let x = Math.max(0, Math.ceil(Math.min(X[i], X[j], X[m]))); x <= x1; x++) {
        const u = ((X[j] - x) * (Y[m] - y) - (X[m] - x) * (Y[j] - y)) / det,
          v1 = ((X[m] - x) * (Y[i] - y) - (X[i] - x) * (Y[m] - y)) / det
        if (u < 0 || v1 < 0 || u + v1 > 1) continue
        const d = u * Z[i] + v1 * Z[j] + (1 - u - v1) * Z[m],
          o = y * S + x
        if (d <= deep[o]) continue
        deep[o] = d
        bad[o] = cover
        if (paint) {
          const g1 = 70 + 130 * (-det / (Math.hypot((X[j] - X[i]) * (Y[m] - Y[i]) - (X[m] - X[i]) * (Y[j] - Y[i]), ((Z[j] - Z[i]) * (Y[m] - Y[i]) - (Z[m] - Z[i]) * (Y[j] - Y[i])) * k, ((X[j] - X[i]) * (Z[m] - Z[i]) - (X[m] - X[i]) * (Z[j] - Z[i])) * k) || 1))
          paint(x, y, cover ? [255, 0, 200] : /^(arm|fore|hand|fist|tips|thumb)/.test(main[i]) ? [g1, g1 * 0.8, g1 * 0.6] : /^(thigh|shin|foot|toes)/.test(main[i]) ? [g1 * 0.6, g1 * 0.8, g1] : [g1, g1, g1])
        }
      }
  }
  return bad.reduce((n, b) => n + b, 0)
}
