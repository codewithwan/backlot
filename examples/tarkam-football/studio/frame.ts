/** Says which piece of a whole world one looks at in the Studio: two grains nobody sees, at two corners of it, and nothing else is measured. */
import * as THREE from 'three'

export function frame(scene: THREE.Scene, [x, y, z, size]: readonly [x: number, y: number, z: number, size: number]) {
  for (const o of scene.children) o.userData.lens = false
  for (const k of [-0.5, 0.5]) {
    const grain = new THREE.Mesh(new THREE.BoxGeometry(1e-3, 1e-3, 1e-3), new THREE.MeshBasicMaterial({ color: '#a98a66' }))
    grain.position.set(x + k * size, y + k * size, z + k * size)
    scene.add(grain)
  }
}
