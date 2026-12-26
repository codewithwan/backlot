/** Models and pictures, read the way the engine reads them. */
import { expect, test } from 'bun:test'
import * as THREE from 'three'
import { bonesOf, turn } from '../kit/bones'
import { openGlb } from '../kit/glb'
import { copyOf } from '../kit/model'
import { Moves } from '../kit/moves'
import { texture } from '../kit/pictures'
import { glb } from './glb'

test('a model is taken apart: its parts, their names and its numbers', () => {
  const { gltf, bin } = openGlb(glb())
  expect(gltf.nodes?.[0].name).toBe('door')
  expect([...new Float32Array(Uint8Array.from(bin.subarray(0, 12)).buffer)]).toEqual([-1, -1, 0])
  expect(() => openGlb(new Uint8Array(40))).toThrow('not a .glb')
})
test('a picture stands upright: three.js counts rows from below, models from above', () => {
  const data = Uint8Array.from([1, 1, 1, 1, 2, 2, 2, 2]),
    first = (below: boolean) => (texture({ width: 1, height: 2, data }, below).image.data as Uint8Array)[0]
  expect([first(true), first(false)]).toEqual([2, 1])
  expect(texture({ width: 1, height: 2, data }, true)).toBeInstanceOf(THREE.Texture)
})

/** Two bones, the second one above the first, and one corner that listens to both. */
function worm() {
  const g = new THREE.BufferGeometry(),
    row = (name: string, list: number[], wide: number) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, wide)),
    [low, high] = ['low', 'high'].map((name) => Object.assign(new THREE.Bone(), { name })),
    all = new THREE.Group(),
    mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial())
  row('position', [0.3, 1.5, 0.2], 3)
  row('skinIndex', [0, 1, 0, 0], 4)
  row('skinWeight', [0.25, 0.75, 0, 0], 4)
  high.position.y = 1
  low.add(high)
  all.add(low, mesh)
  all.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton([low, high]), new THREE.Matrix4())
  const bend = (name: string, angle: number) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, angle))
    return new THREE.AnimationClip(name, 1, [
      new THREE.QuaternionKeyframeTrack('high.quaternion', [0, 1], [0, 0, 0, 1, ...q.toArray()]),
    ])
  }
  all.animations = [bend('bow', 1), bend('rest', 0)]
  return all
}
test('bones put a corner where three.js puts it', () => {
  const all = worm(),
    mesh = all.children[1] as THREE.SkinnedMesh
  all.children[0].children[0].rotation.set(0.3, 0.5, 0.9)
  all.position.set(2, 0, 1)
  all.updateMatrixWorld(true)
  turn.now++
  const rows = bonesOf(mesh),
    { x, y, z } = mesh.getVertexPosition(0, new THREE.Vector3()),
    ours = [0, 1, 2].map((r) =>
      [0, 1].reduce((sum, b) => {
        const at = b * 12 + r * 4
        return (
          sum + (rows[at] * 0.3 + rows[at + 1] * 1.5 + rows[at + 2] * 0.2 + rows[at + 3]) * [0.25, 0.75][b]
        )
      }, 0),
    )
  // the bones moved with the whole, and so did the mesh: three.js counts from the mesh
  const theirs = new THREE.Vector3(x, y, z)
  if (mesh.bindMode === 'attached') theirs.applyMatrix4(mesh.matrixWorld)
  theirs.toArray().forEach((n, i) => expect(ours[i]).toBeCloseTo(n, 5))
})
test('a copy of a model has bones of its own', () => {
  const a = worm(),
    b = copyOf(a),
    bones = (o: THREE.Group) => (o.children[1] as THREE.SkinnedMesh).skeleton.bones
  expect(bones(b)[1]).toBe(b.children[0].children[0] as THREE.Bone)
  expect(bones(b)[1]).not.toBe(bones(a)[1])
})
test('a movement that plays once gives way to the next', () => {
  const m = new Moves(worm()),
    high = m.object.children[0].children[0]
  expect(m.names).toEqual(['bow', 'rest'])
  m.play('bow', { once: true, then: 'rest', fade: 0.1 })
  m.step(0.5)
  expect(high.rotation.z).toBeGreaterThan(0.3)
  m.step(0.6)
  expect(m.playing).toBe('rest')
  m.step(0.2)
  expect(high.rotation.z).toBeCloseTo(0, 3)
  expect(() => m.play('fly')).toThrow('bow, rest')
})
