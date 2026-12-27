/** Bones of a SkinnedMesh as the shader wants them: three rows for each, and with them a corner goes straight to its place in the world. */
import * as THREE from 'three'

/** A skeleton that knows already where its bones are: three rows for each, straight from the shape as it was made to its place in the world. For
    crowds whose movements were worked out before. */
export type Ready = THREE.Skeleton & { rows?: Float32Array }
type Known = { rows: Float32Array; inverse: THREE.Matrix4[]; at: number; of: THREE.Skeleton }
const known = new WeakMap<THREE.SkinnedMesh, Known>()
/** Goes up by one with every picture, so nobody is worked out twice for shadow, mirror and view. */
export const turn = { now: 0 }

export function bonesOf(mesh: THREE.SkinnedMesh) {
  const { skeleton, bindMatrix } = mesh,
    { rows: ready } = skeleton as Ready
  if (ready) return ready
  let k = known.get(mesh)
  if (!k || k.of !== skeleton) {
    const inverse = skeleton.boneInverses.map((m) => m.clone().multiply(bindMatrix))
    k = { rows: new Float32Array(skeleton.bones.length * 12), inverse, at: -1, of: skeleton }
    known.set(mesh, k)
  }
  if (k.at === turn.now) return k.rows
  k.at = turn.now
  const { rows, inverse } = k,
    { bones } = skeleton
  for (let i = 0; i < bones.length; i++) {
    const p = bones[i].matrixWorld.elements,
      q = inverse[i].elements,
      o = i * 12
    for (let r = 0; r < 3; r++) {
      const [x, y, z, w] = [p[r], p[r + 4], p[r + 8], p[r + 12]]
      rows[o + r * 4] = x * q[0] + y * q[1] + z * q[2]
      rows[o + r * 4 + 1] = x * q[4] + y * q[5] + z * q[6]
      rows[o + r * 4 + 2] = x * q[8] + y * q[9] + z * q[10]
      rows[o + r * 4 + 3] = x * q[12] + y * q[13] + z * q[14] + w
    }
  }
  return rows
}
