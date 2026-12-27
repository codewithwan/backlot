/** What light does on a surface beyond colour, roughness and metal: it goes a little way into skin and wax, and it catches the edge of a shape. */
import * as THREE from 'three'

export type Surface = {
  /** How far light goes in, for each of red, green and blue, 0 to 1. */ soft?: THREE.Vector4
  /** The colour of the edge, and how narrow it is. */ rim?: THREE.Vector4
}
export const surfaceOf = (m: THREE.Material) => m.userData.surface as Surface | undefined
const c = new THREE.Color(),
  own = (m: THREE.Material) => (m.userData.surface ??= {}) as Surface

/** Subsurface scattering, the cheap kind: where light ends on skin, wax or a leaf it does not stop at once but bleeds on in this colour. With a
    `roughnessMap` its red says where: 1 = skin, 0 = cloth, so that one material can be both. */
export function soft<T extends THREE.Material>(
  material: T,
  { color = '#ff5a36' as THREE.ColorRepresentation, strength = 0.5 } = {},
) {
  c.set(color)
  own(material).soft = new THREE.Vector4(c.r, c.g, c.b, strength)
  return material
}
/** Fresnel rim: a thin light along the outline, as if the sky stood behind it. Lifts a figure off its background. A higher `narrow` is a thinner line. */
export function rim<T extends THREE.Material>(
  material: T,
  { color = '#ffe2b8' as THREE.ColorRepresentation, strength = 0.4, narrow = 3 } = {},
) {
  c.set(color).multiplyScalar(strength)
  own(material).rim = new THREE.Vector4(c.r, c.g, c.b, narrow)
  return material
}
