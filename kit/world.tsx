/** The window into a world of three.js, in the middle of ordinary React. The world is a class of the game's own: a scene, a camera, and a step. */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { engine } from './door'
import { alike } from './materials'

export interface World {
  /** Everything in it. Give it a `background` colour, lights and fog as in any scene of three.js. */
  scene: THREE.Scene
  /** Moves everything on by so many seconds, and says with the camera from where it is seen. */
  step(secs: number, camera: THREE.PerspectiveCamera): void
  dispose?(): void
}
/** A picture that took very long, such as after the window was hidden, is not one great leap. */
const MOST = 0.1

function Inside({ world }: { world: World }) {
  const { gl, camera } = useThree()
  useEffect(() => () => world.dispose?.(), [world])
  useFrame((_, secs) => {
    world.step(Math.min(MOST, secs), camera as THREE.PerspectiveCamera)
    gl.render(world.scene, camera)
  }, 1)
  return null
}
export function View({ world, open = 50 }: { world: World; open?: number }) {
  return (
    <Canvas
      flat
      camera={{ fov: open, near: 0.1, far: 1000 }}
      onCreated={({ gl }) => {
        // the engine draws like this by itself
        if (!engine) alike(gl as unknown as THREE.WebGLRenderer)
      }}
    >
      <Inside world={world} />
    </Canvas>
  )
}
