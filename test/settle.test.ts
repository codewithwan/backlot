/** Working out less must not move anything: what is seen stands exactly where three.js would put it. */
import { expect, test } from 'bun:test'
import * as THREE from 'three'
import { settle } from '../native/settle'

function dice(seed: number) {
  let a = seed * 7919 + 1
  return () => (a = (a * 16807) % 2147483647) / 2147483647
}
/** Two trees of the same things; the second one is left to three.js. */
function grow(r: () => number) {
  const pairs: [THREE.Object3D, THREE.Object3D][] = [[new THREE.Scene(), new THREE.Scene()]]
  for (let i = 0; i < 60; i++) {
    const [a, b] = pairs[Math.floor(r() * pairs.length)],
      made = [new THREE.Object3D(), new THREE.Object3D()] as [THREE.Object3D, THREE.Object3D]
    a.add(made[0])
    b.add(made[1])
    pairs.push(made)
  }
  return pairs
}
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent))
test('whatever moves, hides, comes back or changes hands, it stands where it should', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = dice(seed),
      pairs = grow(r)
    for (let picture = 1; picture < 80; picture++) {
      for (let n = 0; n < 6; n++) {
        const i = 1 + Math.floor(r() * (pairs.length - 1)),
          what = r(),
          [x, y, z] = [r(), r(), r()]
        for (const o of pairs[i])
          if (what < 0.3) o.position.set(x, y, z)
          else if (what < 0.5) o.rotation.set(x, y, z)
          else if (what < 0.6) o.scale.set(x + 0.1, y + 0.1, z + 0.1)
          else if (what < 0.9) o.visible = !o.visible
          else o.quaternion.set(x, y, z, 1).normalize()
        // somebody asks in between, as a game may do
        if (what > 0.97) pairs[i][0].updateMatrixWorld()
      }
      // now and then a picture without this scene
      if (r() < 0.1) continue
      settle(pairs[0][0], picture)
      pairs[0][1].updateMatrixWorld(true)
      for (const [a, b] of pairs)
        if (shown(a))
          a.matrixWorld.elements.forEach((n, k) =>
            expect(Math.abs(n - b.matrixWorld.elements[k])).toBeLessThan(1e-9),
          )
    }
  }
})
test('a thing that keeps its own matrix is moved by its parent only', () => {
  const a = new THREE.Object3D(),
    b = new THREE.Object3D()
  a.add(b)
  b.matrixAutoUpdate = false
  b.matrix.makeTranslation(1, 2, 3)
  settle(a, 1)
  a.position.x = 5
  settle(a, 2)
  expect(b.matrixWorld.elements.slice(12, 15)).toEqual([6, 2, 3])
})
