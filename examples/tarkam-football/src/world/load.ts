/** Reads the bodies of players, by the names that `bodyOf` gives them. Whoever makes a player before that gets one that shows up as soon as his is there. */
import { model } from 'backlot'
import type * as THREE from 'three'
import { made } from './bodies'
import { lively } from './surface'

const asked = new Map<string, Promise<void>>()
async function read(id: string) {
  const g = await model(`/assets/players/${id}.glb`)
  g.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return
    made.set(id, o as THREE.Mesh)
    lively((o as THREE.Mesh).material as THREE.Material)
  })
}
export function ready(ids: readonly string[]) {
  return Promise.all(
    ids.map((id) => {
      const p = asked.get(id) ?? read(id)
      asked.set(id, p)
      return p
    }),
  )
}
