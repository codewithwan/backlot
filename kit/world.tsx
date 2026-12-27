/** The window into a world of three.js, in the middle of ordinary React. The world is a class of the game's own: a scene, a camera, and a step. */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { engine } from './door'
import { alike } from './alike'
import { Glow } from './glow'
import { LIGHT } from './light'

export type Film = {
  /** Bright things shine a little into their surroundings, 0 to 1. */ glow?: number
  /** Darker corners, 0 to 1. */ corners?: number
  /** The curve of a film over all colours (ACES tone mapping), 0 to 1. Without it a colour is exactly what was set. */ tone?: number
  /** How bright it is before that curve. */ exposure?: number
}
export interface World {
  /** Everything in it. Give it a `background` colour, lights and fog as in any scene of three.js. */
  scene: THREE.Scene
  /** Moves everything on by so many seconds, and says with the camera from where it is seen. */
  step(secs: number, camera: THREE.PerspectiveCamera): void
  /** How it is filmed. The Studio uses it too; what `<View>` says wins. */ grade?: Film
  dispose?(): void
}
/** A picture that took very long, such as after the window was hidden, is not one great leap. */
const MOST = 0.1

function Inside({ world, ...said }: { world: World } & Film) {
  const { gl, camera } = useThree(),
    soft = useMemo(() => (engine ? null : new Glow()), [])
  useEffect(() => () => world.dispose?.(), [world])
  useEffect(() => () => soft?.dispose(), [soft])
  useFrame((_, secs) => {
    world.step(Math.min(MOST, secs), camera as THREE.PerspectiveCamera)
    const own = world.grade,
      { glow = own?.glow ?? 0, corners = own?.corners ?? 0 } = said,
      { tone = own?.tone ?? 0, exposure = own?.exposure ?? 1 } = said,
      film = { glow, edge: corners }
    LIGHT.uFilm.value.set(tone, exposure)
    if (soft && (glow || corners)) return soft.draw(gl, world.scene, camera, film)
    // our own engine does it by itself
    if (engine) (gl as unknown as { film: (f: typeof film) => void }).film(film)
    gl.render(world.scene, camera)
  }, 1)
  return null
}
export function View({
  world,
  open = 50,
  glow,
  corners,
  tone,
  exposure,
}: { world: World; open?: number } & Film) {
  return (
    <Canvas
      flat
      camera={{ fov: open, near: 0.1, far: 1000 }}
      onCreated={({ gl }) => {
        // the engine draws like this by itself
        if (!engine) alike(gl as unknown as THREE.WebGLRenderer)
      }}
    >
      <Inside world={world} glow={glow} corners={corners} tone={tone} exposure={exposure} />
    </Canvas>
  )
}
