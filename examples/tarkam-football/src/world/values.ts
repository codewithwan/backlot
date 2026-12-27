/** The numbers and colours of the place. The Studio changes them while the game runs, so read them when you need them and keep no copy. */
import values from '../values.json'

export const { field: FIELD, light: LIGHT, camera: CAMERA, skin: SKIN } = values
/** A number from 0 to 1 that is the same for the same place every time. */
export function dice(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
