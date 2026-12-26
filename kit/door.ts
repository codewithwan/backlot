/** What only our own engine can do: the window, how pictures are spread over time, and what they cost. Null in a browser, which does all that
    by itself and tells nobody. The other side is engine/src/screen.rs. */
export type Screen = {
  /** Fills the screen, or not. Always says which. */ full: (on?: boolean) => boolean
  /** How large the window should be, in points. */ size: (w: number, h: number) => void
  /** Pictures wait for the screen. */ sync: (on: boolean) => void
  /** Most pictures a second, 0 = as many as the screen shows. */ limit: (n: number) => void
  /** Pictures a second the screen can show, milliseconds the last one waited for it, milliseconds of the graphics card (0 = it does not
      say), and memory in MB. */
  times: () => number[]
  /** Keeps the next picture that is drawn, with a note beside it, and says where. Nobody waits for it. `most` = how wide it may be at most, 0 = as
      it is; `bare` = without the menus; `part` = how much of the middle is kept, 1 = all. Show it again with `<img src="photo:name">`. */
  photo?: (
    name: string,
    note: string,
    picture: boolean,
    most?: number,
    bare?: boolean,
    part?: number,
  ) => string | null
  /** One of these photos as the PNG it is, and one that nobody wants any more. */
  kept?: (name: string) => Uint8Array | null
  forget?: (name: string) => void
  /** What the graphics card is called. */ card: string
}
type Engine = {
  screen: Screen
  quit: () => void
  system: string
  /** Somebody is working on the game (`backlot dev`). */ dev: boolean
  /** What `carry` said before the last change. */ carried: string
  /** Where the player is, for a report of a crash. Never sent anywhere. */ tale: (words: string) => void
  bytes: (path: string) => Uint8Array | null
  picture: (png: Uint8Array) => { width: number; height: number; data: Uint8Array } | null
}
export const engine: Engine | null = (globalThis as { engine?: Engine }).engine ?? null
/** Things that players do not get. */
export const ours = !!(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV || !!engine?.dev
/** What the next script should know when something changes while the game runs: give back where the player is, and read `carried` at the start. */
export const carry = { now: () => '' }
export const carried = engine?.carried ?? ''
export const screenOf = engine?.screen ?? null
