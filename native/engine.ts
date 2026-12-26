/** Everything the Rust engine can do for us. See engine/src/script.rs, which is the other side of this door. */
import type { Screen } from '../kit/door'
export type Engine = {
  now: () => number
  log: (...words: string[]) => void
  card: string
  system: string
  /** The language of the computer, such as id-ID. */ language: string
  /** Like log, and written down for whoever wants to know what went wrong. */ warn: (
    ...words: string[]
  ) => void
  quit: () => void
  dev: boolean
  carried: string
  tale: (words: string) => void
  /** Lets go of everything nobody can reach any more. Takes a moment: only while nothing moves. */ tidy: () => void
  pipeline: (id: number, vertex: string, fragment: string, lanes: Uint32Array, state: Uint32Array) => void
  buffer: (id: number, data: Uint8Array) => void
  forget: (id: number) => void
  texture: (id: number, w: number, h: number, levels: Uint8Array[], sharp: boolean) => void
  draw: (orders: Uint32Array, values: Uint8Array, r: number, g: number, b: number) => void
  /** A file that belongs to the game, such as the logo. */
  asset: (path: string) => string | null
  /** The same as bytes, for models and pictures. */
  bytes: (path: string) => Uint8Array | null
  /** A PNG as points: red, green, blue and how solid, from the top left. */
  picture: (png: Uint8Array) => { width: number; height: number; data: Uint8Array } | null
  /** Shapes made beforehand, see build/shapes.ts. */
  shapes: (
    path: string,
  ) => { plan: string; numbers: (Float32Array | Uint16Array | Uint32Array | Uint8Array)[] } | null
  read: (name: string) => string | null
  write: (name: string, text: string) => void
  ui: Menus
  sound: Ears
  screen: Screen
}
/** The sound card and its mixer. Times are seconds. See engine/src/sound. */
export type Ears = {
  /** There is a speaker. */ works: boolean
  now: () => number
  load: (id: number, path: string) => void
  /** How long a recording is. 0 = could not be read, -1 = still being read. */ secs: (id: number) => number
  /** Makes a volume, or hangs it somewhere else. */ volume: (id: number, to: number) => void
  forget: (id: number) => void
  /** 0 = there at once, 1 = straight there by then, 2 = closer and closer from then on. */
  plan: (id: number, kind: number, value: number, when: number, slow: number) => void
  cancel: (id: number, from: number) => void
  value: (id: number) => number
  /** `from` = where in the recording it begins. */
  play: (recording: number, to: number, when: number, pace: number, from: number) => void
  /** Lets go of a recording. */ drop: (id: number) => void
  pause: (on: boolean) => void
  playing: () => number
}
/** The boxes of the menus. See engine/src/menus.rs. */
export type Menus = {
  make: (id: number) => void
  forget: (id: number) => void
  kids: (id: number, kids: number[]) => void
  /** Says what it could not read, or nothing. */
  style: (id: number, words: string) => string | null | undefined
  paint: (id: number, numbers: Float32Array) => void
  scroll: (id: number, x: number, y: number) => void
  text: (id: number, words: string[], inks: Float32Array, how: Float32Array) => void
  picture: (id: number, svg: string, w: number, h: number) => void
  canvas: (id: number, sketch: number) => void
  hole: (id: number) => void
  boxes: (id: number) => void
  sketch: (id: number, w: number, h: number, shown: boolean, orders: Float32Array) => void
  points: (id: number, w: number, h: number, data: Uint8Array) => void
  wipe: (id: number) => void
  arrange: (w: number, h: number, scale: number) => void
  /** Gives back the windows into other worlds, from the back to the front. */
  build: () => number[]
  /** x, y, width, height, and how much there is to scroll. */
  rect: (id: number) => number[]
  hit: (x: number, y: number) => number
}
declare const engine: Engine
export const native: Engine = engine
