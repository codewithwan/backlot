/** What each technique does, on this field: it is switched off and on again, over and over, so that everybody sees what it is good for. The words
    are explained in node_modules/backlot/docs/TERMS.md. */
import type { Made } from 'backlot/studio'
import * as THREE from 'three'
import type { Move } from '../src/world/player'
import { Show } from '../src/world/show'
import type { Mood } from '../src/world/weather'
import { frame } from './frame'

/** Switches it on or off. */
type Switch = (on: boolean) => void
type Lit = THREE.MeshStandardMaterial & { userData: { surface?: Record<string, unknown> } }
/** `at` = where one looks: the middle of a box and how large it is. Without it: at him. */
type Technique = { name: string; mood?: Mood; move?: Move; at?: [x: number, y: number, z: number, size: number]; find: (s: Show) => Switch[] }
const GROUND: Technique['at'] = [-4.6, 0.12, 0.6, 0.6],
  FACE: Technique['at'] = [-6.5, 1.06, 0, 0.3]

const all = (s: Show) => {
  const out: THREE.Object3D[] = []
  s.scene.traverse((o) => out.push(o))
  return out
}
const named = (s: Show, name: string) => all(s).filter((o) => o.name === name)
const materials = (s: Show) => [...new Set(all(s).flatMap((o) => ((o as THREE.Mesh).material ?? []) as Lit | Lit[]))]
/** Takes one thing away from whatever has it, and gives it back. */
function lend<T extends object>(from: T, key: keyof T, none: unknown = null, then = () => {}): Switch[] {
  const was = from[key]
  if (!was) return []
  return [
    (on) => {
      from[key] = (on ? was : none) as T[keyof T]
      then()
    },
  ]
}
const picture = (s: Show, key: 'map' | 'normalMap' | 'roughnessMap', of = (_: Lit) => true) => materials(s).filter(of).flatMap((m) => lend(m, key, null, () => (m.needsUpdate = true)))
const surface = (s: Show, key: 'soft' | 'rim') => materials(s).flatMap((m) => (m.userData.surface ? lend(m.userData.surface, key, undefined, () => (m.needsUpdate = true)) : []))

export const TECHNIQUES: Record<string, Technique> = {
  noise: { name: '01 Noise: the ground is never plain', at: GROUND, find: (s) => picture(s, 'map', (m) => m.vertexColors) },
  bump: { name: '02 Bump: cracks catch the light', at: GROUND, find: (s) => picture(s, 'normalMap') },
  roughness: { name: '03 Roughness: wet eyes, dull cloth', at: FACE, find: (s) => picture(s, 'roughnessMap') },
  ao: { name: '04 Ambient occlusion: dark where things touch the ground', at: [-9.7, 0.3, -3, 1.2], find: (s) => named(s, 'baked').flatMap((o) => lend(o, 'visible', false)) },
  shadow: { name: '05 Shadow: everything stands in the sun', at: [-6.4, 0.45, 0, 1], find: (s) => all(s).filter((o) => (o as THREE.DirectionalLight).isDirectionalLight).flatMap((o) => lend(o, 'castShadow', false)) },
  skin: { name: '06 Subsurface: light goes into skin', at: FACE, find: (s) => surface(s, 'soft') },
  mirror: { name: '07 Reflection: puddles show the world', mood: 'puddles', at: [-6.9, 0.4, 3.4, 2], find: (s) => named(s, 'water').flatMap((o) => lend(o.userData, 'mirror', undefined)) },
  rim: { name: '08 Rim: a line of light around the body', mood: 'dusk', at: FACE, find: (s) => surface(s, 'rim') },
  fog: { name: '09 Fog: far things take the colour of the air', mood: 'rain', at: [-3, 1.2, -4, 4], find: (s) => lend(s.scene, 'fog') },
  bloom: { name: '10 Bloom: lamps glow', mood: 'dusk', at: [-6, 2.4, -9, 5], find: (s) => lend(s.grade, 'glow', 0) },
  aces: { name: '11 ACES: colours like on film', at: [-3, 1.2, -4, 4], find: (s) => lend(s.grade, 'tone', 0) },
}
/** So long it stays as it is. */
const STAY = 1.5
export function technique(moment: string): Made {
  const { mood, move, at, find } = TECHNIQUES[moment],
    show = new Show('ujang', move, mood),
    camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 1000)
  if (at) frame(show.scene, at)
  let t = 0,
    on = true,
    parts: Switch[] | null = null
  return {
    object: show.scene,
    film: () => show.grade,
    signals: () => ({ on: +on }),
    step: (secs) => {
      show.step(secs, camera)
      // first everything is there, and then nothing of it
      parts ??= find(show)
      t += secs
      const now = Math.floor(t / STAY) % 2 === 0
      if (now === on) return
      on = now
      for (const p of parts) p(on)
    },
  }
}
