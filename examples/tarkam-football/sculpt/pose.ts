/** Puts a finished body into a pose, with the bones of the game, and leaves it there. */
import * as THREE from 'three'
import { bones, BONES, inverses, type Sizes } from '../src/world/body/bones'
import type { Pose } from '../src/world/body/pose'
import { type Reach, Rig } from '../src/world/body/rig'
import type { Baked } from './skin'

export function posed(b: Baked, z: Sizes, pose: Pose, reach: [Reach, Reach] = ['hips', 'hips']): Baked {
  const own = bones(z)
  const rig = new Rig(own, z)
  rig.apply(pose, reach)
  rig.cloth(0, 0)
  own.hips.updateMatrixWorld(true)
  const m = inverses(z).map((q, i) => own[BONES[i]].matrixWorld.clone().multiply(q)),
    turns = m.map((q) => new THREE.Matrix3().setFromMatrix4(q)),
    [p, q, sum] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    out = { ...b, at: b.at.slice(), normal: b.normal.slice() }
  for (const [l, dir] of [[out.at, false], [out.normal, true]] as const)
    for (let i = 0; i < l.length / 3; i++) {
      p.fromArray(l, i * 3)
      sum.set(0, 0, 0)
      for (let k = 0; k < 4; k++) {
        const w = b.weights[i * 4 + k],
          j = b.joints[i * 4 + k]
        if (w) sum.addScaledVector(dir ? q.copy(p).applyMatrix3(turns[j]) : q.copy(p).applyMatrix4(m[j]), w)
      }
      if (dir) sum.normalize()
      sum.toArray(l, i * 3)
    }
  return out
}
