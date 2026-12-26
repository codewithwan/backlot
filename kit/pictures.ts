/** Pictures of the game, the same way in a browser and in the engine. Only PNG: anything else is made into one first. */
import * as THREE from 'three'
import { engine } from './door'

type Points = { width: number; height: number; data: Uint8Array }
export async function bytes(url: string): Promise<Uint8Array> {
  if (engine) {
    const b = engine.bytes(url.replace(/^\//, ''))
    if (!b) throw new Error(`${url} is not there`)
    return b
  }
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}
export async function points(png: Uint8Array): Promise<Points> {
  if (engine) {
    const p = engine.picture(png)
    if (!p) throw new Error('not a PNG')
    return p
  }
  const map = await createImageBitmap(new Blob([png as Uint8Array<ArrayBuffer>]), {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    }),
    g = new OffscreenCanvas(map.width, map.height).getContext('2d')!
  g.drawImage(map, 0, 0)
  const { width, height, data } = g.getImageData(0, 0, map.width, map.height)
  return { width, height, data: new Uint8Array(data.buffer) }
}
/** three.js counts its rows from below, models count from above. */
export function texture({ width, height, data }: Points, fromBelow: boolean) {
  const row = width * 4,
    turned = fromBelow ? new Uint8Array(data.length) : data
  if (fromBelow)
    for (let y = 0; y < height; y++) turned.set(data.subarray(y * row, (y + 1) * row), (height - 1 - y) * row)
  const t = new THREE.DataTexture(turned, width, height)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
/** A PNG for the `map` of a material. */
export const picture = async (url: string) => texture(await points(await bytes(url)), true)
