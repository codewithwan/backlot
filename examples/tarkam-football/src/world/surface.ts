/** What makes somebody look alive in the light: it goes a little way into his skin, and the sky catches the edge of him. */
import { rim, soft } from 'backlot'
import type * as THREE from 'three'
import { SKIN } from './values'

export const lively = <T extends THREE.Material>(m: T) => rim(soft(m, { color: SKIN.deep, strength: SKIN.soft }), { color: SKIN.rim, strength: SKIN.edge, narrow: SKIN.narrow })
