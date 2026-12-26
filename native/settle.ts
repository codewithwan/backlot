/** Where everything stands in the world, before a picture is drawn. three.js works that out for every single thing at every picture, also for
    what is hidden and for the hundreds that never move, and that was the dearest thing we did. Here only what is seen and has moved is worked
    out again. */
import * as THREE from 'three'

/** How a thing stood when it was last worked out, and at which picture that was. */
type Stood = { at: number; own: Float64Array }
type Known = THREE.Object3D & { stood?: Stood }
type Raw = { _x: number; _y: number; _z: number; _w: number }
const plain = THREE.Object3D.prototype.updateMatrixWorld

/** Has it moved since? Remembers how it stands now. */
function moved({ position: p, quaternion, scale: s }: THREE.Object3D, own: Float64Array) {
  const q = quaternion as unknown as Raw
  if (
    own[0] === p.x &&
    own[1] === p.y &&
    own[2] === p.z &&
    own[3] === q._x &&
    own[4] === q._y &&
    own[5] === q._z &&
    own[6] === q._w &&
    own[7] === s.x &&
    own[8] === s.y &&
    own[9] === s.z
  )
    return false
  own[0] = p.x
  own[1] = p.y
  own[2] = p.z
  own[3] = q._x
  own[4] = q._y
  own[5] = q._z
  own[6] = q._w
  own[7] = s.x
  own[8] = s.y
  own[9] = s.z
  return true
}
/** `picture` goes up by one with every picture. Whatever was hidden in the last one is worked out anew: whoever carries it may have moved. */
export function settle(o: Known, picture: number, force = false) {
  if (!o.visible) return
  // cameras and the like know themselves what else has to be done
  if (o.updateMatrixWorld !== plain) return void o.updateMatrixWorld(force)
  let was = o.stood
  if (!was) was = o.stood = { at: -9, own: new Float64Array(10).fill(NaN) }
  let anew = force || was.at < picture - 1 || o.matrixWorldNeedsUpdate
  was.at = picture
  if (o.matrixAutoUpdate && moved(o, was.own)) {
    o.updateMatrix()
    anew = true
  }
  if (anew) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix)
    else o.matrixWorld.copy(o.matrix)
    o.matrixWorldNeedsUpdate = false
  }
  const { children } = o
  for (let i = 0; i < children.length; i++) settle(children[i], picture, anew)
}
