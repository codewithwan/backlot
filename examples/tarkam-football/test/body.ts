/** Measures a player as he moves: where his skin is after the bones have bent it. */
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { BONES, inverses } from '../src/world/body/bones'
import type { Player } from '../src/world/player'

type Skin = { at: Float32Array; joints: Uint8Array; weights: Float32Array; many: number }
const known = new Map<string, Skin>()
/** The corners in his file. Of everything above the knees every sixth is enough: that never comes near the ground. */
function skin(id: string): Skin {
  let s = known.get(id)
  if (s) return s
  const b = readFileSync(`${import.meta.dir}/../public/assets/players/${id}.glb`),
    long = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + long).toString()),
    a = g.meshes[0].primitives[0].attributes,
    raw = (n: number) => {
      const v = g.bufferViews[g.accessors[n].bufferView],
        from = b.byteOffset + 28 + long + v.byteOffset
      return b.buffer.slice(from, from + v.byteLength)
    },
    [at, joints, weights] = [new Float32Array(raw(a.POSITION)), new Uint8Array(raw(a.JOINTS_0)), new Float32Array(raw(a.WEIGHTS_0))],
    low = new Set(['shinL', 'shinR', 'footL', 'footR', 'toesL', 'toesR'].map((n) => BONES.indexOf(n as never))),
    keep = Array.from({ length: at.length / 3 }, (_, i) => i).filter((i) => i % 6 === 0 || low.has(joints[i * 4]))
  s = {
    at: Float32Array.from(keep.flatMap((i) => [...at.subarray(i * 3, i * 3 + 3)])),
    joints: Uint8Array.from(keep.flatMap((i) => [...joints.subarray(i * 4, i * 4 + 4)])),
    weights: Float32Array.from(keep.flatMap((i) => [...weights.subarray(i * 4, i * 4 + 4)])),
    many: keep.length,
  }
  known.set(id, s)
  return s
}
/** How high his lowest corner is right now. */
export function lowest(p: Player) {
  p.object.updateMatrixWorld(true)
  const { at, joints, weights, many } = skin(p.id),
    rows = inverses(p.sizes).map((q, i) => {
      const e = p.bone(BONES[i]).matrixWorld.clone().multiply(q).elements
      return [e[1], e[5], e[9], e[13]]
    })
  let low = 9
  for (let i = 0; i < many; i++) {
    let y = 0
    for (let k = 0; k < 4; k++) {
      const w = weights[i * 4 + k]
      if (!w) continue
      const r = rows[joints[i * 4 + k]]
      y += w * (r[0] * at[i * 3] + r[1] * at[i * 3 + 1] + r[2] * at[i * 3 + 2] + r[3])
    }
    low = Math.min(low, y)
  }
  return low
}
/** The ball of a foot, from where he stands. */
export function sole(p: Player, side: 'L' | 'R') {
  p.object.updateMatrixWorld(true)
  return p.bone(`toes${side}`).getWorldPosition(new THREE.Vector3())
}
