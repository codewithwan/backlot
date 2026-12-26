/** What a project gives to Lens so that everything in it can be looked at. Nothing in this folder knows any game: a project writes one object
    of this shape, puts it on a page, and has the panel, the film strips and every measure. */

/** From where to look. `whole` = the thing by itself on a plain ground, nothing in front of it; otherwise as people will see it. */
export type Look = { yaw: number; pitch: number; zoom: number; whole: boolean }
/** One state or part of a subject that can be opened by itself. */
export type Moment = readonly [id: string, name: string]
export type Subject = {
  id: string
  name: string
  group: string
  moments?: readonly Moment[]
  /** How long it takes before it repeats, in seconds, when that is known. */
  secs?: number
  /** It is a variant of this other one, and is called `short` among them. A list shows only the other one. */
  of?: string
  short?: string
  /** It looks along x, as a car that drives past: its front is where others have their side. */
  along?: boolean
  /** Where a small picture of it is, for the list. */
  picture?: string
}
/** One thing that moves, at one instant: where it is, whether it is drawn, and how large it is. */
export type Point = { name: string; at: readonly [number, number, number]; seen: boolean; size: number }
export type SoundFile = { id: string; name: string; group: string; url: string; loops?: boolean }

export interface Target {
  /** The name of the project, for the top of the panel. */
  project: string
  /** Everything it draws on. Lens moves it into its own frame. */
  canvas: HTMLCanvasElement
  subjects(): readonly Subject[]
  /** Puts it on the stage from its very beginning. The same id twice gives the same pictures twice. */
  open(id: string, moment?: string): void | Promise<void>
  resize(width: number, height: number): void
  /** Moves everything on by exactly so many seconds, and draws it. 0 only draws. */
  step(dt: number, look: Look): void
  /** Everything that moves by itself, for the judgement about motion. */
  points?(): Point[]
  /** How large the thing is, in the measure of its points. Without it Lens takes the room everything has moved in. */
  size?(): number
  /** Numbers of its own worth a curve, for example how far a mouth is open. */
  signals?(): Record<string, number>
  /** What this picture costs: triangles, draw calls, particles. */
  count?(): Record<string, number>
  sounds?(): readonly SoundFile[]
}
export const FRONT: Look = { yaw: 0, pitch: 0.12, zoom: 1, whole: true }
/** Named places to look from, for a command line and for buttons. */
export const ANGLES: Record<string, Pick<Look, 'yaw' | 'pitch'>> = {
  front: { yaw: 0, pitch: 0.08 },
  half: { yaw: 0.7, pitch: 0.16 },
  side: { yaw: Math.PI / 2, pitch: 0.08 },
  back: { yaw: Math.PI, pitch: 0.1 },
  other: { yaw: -Math.PI / 2, pitch: 0.08 },
  above: { yaw: 0.01, pitch: 1.35 },
  below: { yaw: 0.01, pitch: -0.8 },
}
/** The same places, seen from where this thing has its front. */
export function anglesOf(q?: Subject) {
  if (!q?.along) return ANGLES
  const { front, side, back, other, half, ...rest } = ANGLES
  return { front: side, half, side: front, back: other, other: back, ...rest }
}
