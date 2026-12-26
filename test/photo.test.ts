import { expect, test } from 'bun:test'

const asked: string[] = []
const put = globalThis as unknown as { engine?: object }
Object.assign((put.engine ??= {}), {
  bytes: (path: string) => (path === 'none.png' ? null : (asked.push(path), new Uint8Array(1))),
  picture: () => ({ width: 1, height: 1, data: new Uint8Array([200, 100, 0, 128]) }),
  ui: {
    points: (_id: number, _w: number, _h: number, data: Uint8Array) => asked.push(`points ${[...data]}`),
    sketch: () => {},
    wipe: () => asked.push('wipe'),
  },
})
const { show, hide } = await import('../native/page/photo')

test('a PNG is read once for all who show it, and goes with the last of them', () => {
  const a = show('/a.png')
  expect(show('/a.png')).toBe(a)
  expect(asked).toEqual(['a.png', 'points 100,50,0,128'])
  hide('/a.png')
  expect(asked).not.toContain('wipe')
  hide('/a.png')
  expect(asked.at(-1)).toBe('wipe')
  show('/a.png')
  expect(asked.filter((x) => x === 'a.png').length).toBe(2)
})
test('a picture that is not there is nothing, and does not stop the page', () => {
  expect(show('/none.png')).toBeNull()
  hide('/none.png')
})
