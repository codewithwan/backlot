/** A flat thing that shows what stands before it: still water, a polished floor, a mirror. The scene is drawn once more for each, so one or two are
    enough. */
import * as THREE from 'three'

export type Mirror = {
  /** 0 to 1. */ strength: number
  /** Small waves, 0 for none. */ ripple: number
  /** Size of its picture against that of the window. */ size: number
  texture: THREE.Texture
  to: THREE.Matrix4
  /** strength, waves, time. */ how: THREE.Vector4
  camera: THREE.PerspectiveCamera
  /** What it leaves out. */ without: (o: THREE.Object3D) => boolean
}
/** How many a scene may have in sight at once. */
export const MIRRORS = 2
export const mirrorOf = (o: THREE.Object3D) => o.userData.mirror as Mirror | undefined

/** Makes a flat mesh into one. Its material keeps colour, picture and roughness: a rough one is blurred.
    `without` = small things nobody misses in it, because everything else is drawn a second time. */
export function mirror<T extends THREE.Mesh>(
  mesh: T,
  { strength = 0.6, ripple = 0, size = 0.5, without = (_: THREE.Object3D): boolean => false } = {},
) {
  mesh.userData.mirror = {
    ...{ strength, ripple, size, texture: new THREE.Texture(), to: new THREE.Matrix4() },
    ...{ how: new THREE.Vector4(), camera: new THREE.PerspectiveCamera(), without },
  } satisfies Mirror
  return mesh
}
const [middle, normal, eye, view, look, goal] = Array.from({ length: 6 }, () => new THREE.Vector3()),
  turned = new THREE.Matrix4(),
  plane = new THREE.Plane(),
  cut = new THREE.Vector4(),
  q = new THREE.Vector4(),
  /** From -1..1 to 0..1. */
  half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
  halfDown = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, -0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

/** The camera on the other side of the mirror. Null when it is seen from behind. `down` = rows of a picture count from above. */
export function behind(mesh: THREE.Mesh, from: THREE.PerspectiveCamera, down: boolean, secs: number) {
  const m = mirrorOf(mesh)!,
    way = mesh.geometry.attributes.normal,
    { camera } = m
  middle.setFromMatrixPosition(mesh.matrixWorld)
  eye.setFromMatrixPosition(from.matrixWorld)
  turned.extractRotation(mesh.matrixWorld)
  if (way) normal.set(way.getX(0), way.getY(0), way.getZ(0))
  else normal.set(0, 0, 1)
  normal.applyMatrix4(turned)
  view.subVectors(middle, eye)
  if (view.dot(normal) > 0) return null
  view.reflect(normal).negate().add(middle)
  turned.extractRotation(from.matrixWorld)
  look.set(0, 0, -1).applyMatrix4(turned).add(eye)
  goal.subVectors(middle, look).reflect(normal).negate().add(middle)
  camera.position.copy(view)
  camera.up.set(0, 1, 0).applyMatrix4(turned).reflect(normal)
  camera.lookAt(goal)
  camera.near = from.near
  camera.far = from.far
  camera.updateMatrixWorld()
  camera.projectionMatrix.copy(from.projectionMatrix)
  m.to
    .copy(down ? halfDown : half)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
  cutOff(camera)
  m.how.set(m.strength, m.ripple, secs, 0)
  return camera
}
/** Nothing that lies behind the mirror may be seen in it: its nearest plane is the mirror itself. */
function cutOff(camera: THREE.PerspectiveCamera) {
  plane.setFromNormalAndCoplanarPoint(normal, middle).applyMatrix4(camera.matrixWorldInverse)
  cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
  const e = camera.projectionMatrix.elements
  q.set((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
  cut.multiplyScalar(2 / cut.dot(q))
  e[2] = cut.x
  e[6] = cut.y
  e[10] = cut.z + 1 - 0.003
  e[14] = cut.w
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
