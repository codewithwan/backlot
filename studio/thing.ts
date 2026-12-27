/** What a game tells the Studio: everything that can be looked at. One file, named `studio` in backlot.json, whose default export is `studio({...})`. */
import * as THREE from 'three'
import type { Film, World } from '../kit/world'
import type { Moment } from '../lens/target'

export type Made = {
  object: THREE.Object3D
  /** Moves it on by so many seconds. */ step?: (secs: number) => void
  /** Numbers of its own worth a curve, for example how far a door is open. */ signals?: () => Record<
    string,
    number
  >
  /** How it is filmed, as `<View>` takes it: glow, corners, tone, exposure. */ film?: () => Film | undefined
  dispose?: () => void
}
export type Thing = {
  /** Small letters and dashes: it stands in the address, and an AI asks for it. */ id: string
  name: string
  /** Under which head it stands in the list. */ group: string
  /** States that can be opened by themselves, such as ['walk', 'Walks']. The first is shown without asking. */ moments?: readonly Moment[]
  /** How long it takes before it repeats, in seconds. */ secs?: number
  /** Made anew every time it is opened. Use `Math.random` as you like: the Studio throws the same dice every time. */
  make: (moment: string) => Made
}
export type Shown = {
  things: readonly Thing[]
  /** The light everything stands in that brings none. */ light?: () => THREE.Light[]
  /** The JSON files of `values` in backlot.json, as the game imports them: then a slider changes the game while it is moved. */
  values?: Record<string, object>
}
export const studio = (s: Shown) => s

/** A whole world of the game as a thing: with its own light, fog and sky. */
export function worldThing(
  id: string,
  name: string,
  make: (moment: string) => World,
  more: Partial<Thing> = {},
) {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 1000)
  return {
    ...{ id, name, group: 'Worlds', ...more },
    make: (moment: string): Made => {
      const w = make(moment)
      return {
        object: w.scene,
        step: (secs) => w.step(secs, camera),
        film: () => w.grade,
        dispose: () => w.dispose?.(),
      }
    },
  } satisfies Thing
}
