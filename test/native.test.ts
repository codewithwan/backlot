/** Our own engine's side: reading styles, lengths and shaders. How it all looks is checked by build/walk.ts. */
import { expect, test } from 'bun:test'
import { lay, translate } from '../native/glsl'
import { expand } from '../native/page/expand'
import { holds } from '../native/page/match'
import { read, split } from '../native/page/sheet'
import { color, fill, len } from '../native/page/values'

const at = { em: 10, w: 1000, h: 500, zoom: 1 } as Parameters<typeof len>[1],
  none = { rules: [], frames: {} }

test('words are split outside brackets and quotes only', () => {
  expect(split('1px solid rgb(1, 2, 3)', ' ')).toEqual(['1px', 'solid', 'rgb(1, 2, 3)'])
  expect(split("a, 'b, c', d", ',').map((s) => s.trim())).toEqual(['a', "'b, c'", 'd'])
})
test('a style sheet becomes rules: who, what, and only when', () => {
  const s = read(
    '.a > b:hover, i { color: red; } @media (max-width: 700px) { .a { top: 1px !important } }',
    none,
  )
  expect(s.rules).toHaveLength(2)
  expect(s.rules[0].on.map((q) => q.parts.length)).toEqual([2, 1])
  expect(s.rules[0].on[0].ties).toContain('>')
  expect(s.rules[1].set).toEqual([['top', '1px', 1]])
  expect(s.rules[1].when).toContain('max-width')
})
test('conditions follow the window and the fingers', () => {
  expect(holds('(max-width: 700px)', { w: 600, h: 400, touch: false })).toBe(true)
  expect(holds('(max-width: 700px)', { w: 800, h: 400, touch: false })).toBe(false)
  expect(holds('(pointer: coarse)', { w: 800, h: 400, touch: true })).toBe(true)
})
test('lengths, sums and choices between them', () => {
  expect(len('2em', at)).toEqual({ px: 20, k: 0 })
  expect(len('50%', at)).toEqual({ px: 0, k: 0.5 })
  expect(len('calc(100% - 2 * 14px)', at)).toEqual({ px: -28, k: 1 })
  expect(len('min(17cqw, 30cqh, 210px)', at)?.px).toBe(150)
  expect(len('clamp(10px, 5cqw, 40px)', at)?.px).toBe(40)
  expect(len('max(16px, env(safe-area-inset-left))', at)?.px).toBe(16)
  expect(len('purple', at)).toBeNull()
})
test('colours, and names that stand for something', () => {
  const now = [0, 0, 0, 1] as const
  expect(color('#fff', now)).toEqual([1, 1, 1, 1])
  expect(color('rgba(255, 0, 0, 0.5)', now)).toEqual([1, 0, 0, 0.5])
  expect(color('currentColor', now)).toEqual([0, 0, 0, 1])
  expect(fill('1px solid var(--a, var(--b))', { '--b': 'red' })).toBe('1px solid red')
})
test('one word for four sides becomes four', () => {
  const m = Object.fromEntries(expand('margin', '1px 2px') as [string, string][])
  expect(m).toEqual({
    'margin-top': '1px',
    'margin-right': '2px',
    'margin-bottom': '1px',
    'margin-left': '2px',
  })
})
test('values lie in memory where a graphics card looks for them', () => {
  const { values } = lay([
    { type: 'float', name: 'a', many: 0 },
    { type: 'vec3', name: 'b', many: 0 },
    { type: 'float', name: 'c', many: 0 },
    { type: 'vec2', name: 'd', many: 3 },
  ])
  // a vec3 starts at sixteen, a float fits right behind it, every part of a list takes sixteen
  expect(values.map((v) => v.at)).toEqual([0, 16, 28, 32])
})
test('a shader for the browser becomes one for a card', () => {
  const s = translate({
    vertex:
      'uniform float uTime; varying vec2 vA; void main(){ vA = uv; gl_Position = vec4(position, uTime); }',
    fragment: 'uniform float uTime; varying vec2 vA; void main(){ gl_FragColor = vec4(vA, uTime, 1.0); }',
    instanced: false,
    points: false,
  })
  expect(s.values.map((v) => v.name)).toEqual(['uTime'])
  expect(s.inputs.map((i) => i.name).sort()).toEqual(['position', 'uv'])
  expect(s.vertex).not.toContain('varying')
  expect(s.fragment).not.toContain('gl_FragColor =')
})
test('lists of colours and places are taken apart, whatever their kind', () => {
  const s = translate({
    vertex: 'uniform vec3 uAt[2]; void main(){ gl_Position = vec4(position + uAt[0] + uAt[1], 1.0); }',
    fragment: 'uniform vec4 uTint[3]; void main(){ gl_FragColor = uTint[2]; }',
    instanced: false,
    points: false,
  })
  expect(s.values.map((v) => v.many)).toEqual([2, 3])
})

test('a shader may read several pictures: the first lies with the camera, the others together', () => {
  const s = translate({
    vertex: 'attribute vec2 uv; varying vec2 v; void main(){ v = uv; gl_Position = vec4(position, 1.0); }',
    fragment:
      'uniform sampler2D a; uniform sampler2D b; varying vec2 v; void main(){ gl_FragColor = texture2D(a, v) + texture2DLodEXT(b, v, 1.0) + texelFetch(b, ivec2(1), 0); }',
    ...{ instanced: false, points: false },
  })
  expect(s.pictures).toEqual(['a', 'b'])
  expect(s.fragment).toContain('texture(sampler2D(picture0, reader0), v)')
  expect(s.fragment).toContain('textureLod(sampler2D(picture1, reader1), v, 1.0)')
  expect(s.fragment).toContain('texelFetch(sampler2D(picture1, reader1), ivec2(1), 0)')
  expect(s.fragment).toContain('layout(set = 1, binding = 0) uniform texture2D picture1')
})
