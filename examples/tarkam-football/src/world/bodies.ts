/** The bodies out of the files, once they are read. Nothing of the engine in here, so a player can be made and measured without it. */
import type * as THREE from 'three'

export const made = new Map<string, THREE.Mesh>()
