/** Models and pictures, read the way the engine reads them. */
import { expect, test } from 'bun:test'
import * as THREE from 'three'
import { openGlb } from '../kit/model'
import { texture } from '../kit/pictures'
import { glb } from './glb'

test('a model is taken apart: its parts, their names and its numbers', () => {
  const { gltf, bin } = openGlb(glb())
  expect(gltf.nodes?.[0].name).toBe('door')
  expect([...new Float32Array(Uint8Array.from(bin.subarray(0, 12)).buffer)]).toEqual([-1, -1, 0])
  expect(() => openGlb(new Uint8Array(40))).toThrow('not a .glb')
})
test('a picture stands upright: three.js counts rows from below, models from above', () => {
  const data = Uint8Array.from([1, 1, 1, 1, 2, 2, 2, 2]),
    first = (below: boolean) => (texture({ width: 1, height: 2, data }, below).image.data as Uint8Array)[0]
  expect([first(true), first(false)]).toEqual([2, 1])
  expect(texture({ width: 1, height: 2, data }, true)).toBeInstanceOf(THREE.Texture)
})
