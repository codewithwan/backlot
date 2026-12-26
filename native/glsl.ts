/** Turns the shaders the view was written with into ones for a real graphics card: every value in a block with a fixed place,
    points as small squares, colours ready for the screen. Pure text, so it can be tested without a card. */

export type Value = {
  name: string
  type: string
  /** How many, for a list; 0 = a single one. */ many: number
  /** Where it starts in the block, in bytes. */ at: number
}
export type Input = { name: string; type: string; place: number }
export type Shader = {
  vertex: string
  fragment: string
  values: Value[]
  bytes: number
  inputs: Input[]
  /** The pictures it reads, by the names of their values. */ pictures: string[]
}
/** Pictures besides the first one, see OTHERS in engine/src/gpu/mod.rs. */
const OTHERS = 7

const SIZE: Record<string, number> = { float: 1, int: 1, vec2: 2, vec3: 3, vec4: 4, mat3: 12, mat4: 16 }
/** Numbers in one corner of an input. */
export const width = (type: string) => SIZE[type]
const KNOWN: Record<string, string> = {
  position: 'vec3',
  normal: 'vec3',
  uv: 'vec2',
  color: 'vec3',
  instanceMatrix: 'mat4',
  instanceColor: 'vec3',
  skinIndex: 'vec4',
  skinWeight: 'vec4',
}
const CAMERA = `layout(set = 0, binding = 0, std140) uniform Camera { mat4 projectionMatrix; mat4 viewMatrix; vec4 eyeAt; vec4 paper; };
layout(set = 0, binding = 2, std140) uniform Thing { mat4 modelMatrix; };
#define cameraPosition eyeAt.xyz
#define modelViewMatrix (viewMatrix * modelMatrix)
`
const SCREEN = `vec4 toScreen(vec4 c){ vec3 q = max(c.rgb, vec3(0.0)); return vec4(mix(pow(q, vec3(0.41666)) * 1.055 - vec3(0.055), q * 12.92, vec3(lessThanEqual(q, vec3(0.0031308)))), c.a); }
`
const bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')

/** Takes out every `kind type a, b[3];` and gives them back as a list. */
function take(text: string, kind: string) {
  const found: { type: string; name: string; many: number }[] = [],
    left = text.replace(
      new RegExp(`\\b${kind}\\s+(\\w+)\\s+([^;]+);`, 'g'),
      (_, type: string, names: string) => {
        for (const n of names.split(',')) {
          const m = /^\s*(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*$/.exec(n)
          if (!m) throw new Error(`cannot read "${kind} ${type} ${n}"`)
          found.push({ type, name: m[1], many: +(m[2] ?? 0) })
        }
        return ''
      },
    )
  return { found, left }
}
/** Places in a block as the card wants them: three numbers start where four would, lists take four each. */
export function lay(list: { type: string; name: string; many: number }[]) {
  const values: Value[] = []
  let at = 0
  for (const u of list) {
    if (values.some((v) => v.name === u.name)) continue
    const n = SIZE[u.type]
    if (!n) throw new Error(`a value of type ${u.type} has no place yet`)
    const step = u.many || n > 2 ? 16 : n * 4
    at = Math.ceil(at / step) * step
    values.push({ ...u, at })
    at += u.many ? u.many * Math.max(16, n * 4) : n * 4
  }
  return { values, bytes: Math.ceil(at / 16) * 16 }
}
const PART: Record<string, string> = { float: '.x', int: '.x', vec2: '.xy', vec3: '.xyz', vec4: '' }
/** In a list everything lies four numbers apart, and not every card agrees on that: read it out of fours instead. */
function inFours(text: string, lists: Value[]) {
  for (const { name, type } of lists) {
    const part = PART[type]
    if (part === undefined) throw new Error(`${name}: a list of ${type} is not possible yet`)
    const find = new RegExp(`\\b${name}\\s*\\[`, 'g')
    for (let m = find.exec(text); m; m = find.exec(text)) {
      let deep = 1,
        i = m.index + m[0].length
      for (; deep && i < text.length; i++) deep += +(text[i] === '[') - +(text[i] === ']')
      text = `${text.slice(0, i)}${part}${text.slice(i)}`
    }
  }
  return text
}
/** Where each picture lies: the first with the camera and the material, all others together. */
const placeOf = (i: number) =>
  i
    ? `layout(set = 1, binding = ${i * 2 - 2}) uniform texture2D picture${i};\nlayout(set = 1, binding = ${i * 2 - 1}) uniform sampler reader${i};\n`
    : 'layout(set = 0, binding = 3) uniform texture2D picture0;\nlayout(set = 0, binding = 4) uniform sampler reader0;\n'
/** Reading a picture, in the words of the card. A corner has nothing to work out its size from, so it reads the largest. */
function reads(text: string, pictures: string[], vertex: boolean) {
  return text.replace(
    /\b(texture2D|texture2DLodEXT|texelFetch)\s*\(\s*(\w+)\s*,/g,
    (_, how: string, name: string) => {
      const i = pictures.indexOf(name)
      if (i < 0) throw new Error(`${name} is no picture`)
      const from = `(sampler2D(picture${i}, reader${i}),`
      return (
        (how === 'texelFetch' ? how : vertex || how === 'texture2DLodEXT' ? 'textureLod' : 'texture') + from
      )
    },
  )
}
const uses = (text: string, name: string) => new RegExp(`\\b${name}\\b`).test(text)

type Source = { vertex: string; fragment: string; instanced: boolean; points: boolean; defines?: object }
export function translate(s: Source): Shader {
  const flags = Object.entries({ ...s.defines, ...(s.instanced ? { USE_INSTANCING: '' } : {}) })
      .map(([k, v]) => `#define ${k} ${v}\n`)
      .join(''),
    part = (text: string) => {
      const u = take(bare(text), 'uniform'),
        v = take(u.left, 'varying'),
        a = take(v.left, 'attribute')
      return { uniforms: u.found, varyings: v.found, inputs: a.found, text: a.left }
    },
    V = part(s.vertex),
    F = part(s.fragment),
    all = [...V.uniforms, ...F.uniforms],
    { values, bytes } = lay(all.filter((u) => u.type !== 'sampler2D')),
    pictures = [...new Set(all.filter((u) => u.type === 'sampler2D').map((u) => u.name))]
  if (pictures.length > OTHERS + 1) throw new Error(`a shader has room for ${OTHERS + 1} pictures`)
  const block = bytes
      ? `layout(set = 0, binding = 1, std140) uniform Look { ${values.map((v) => `${v.many ? 'vec4' : v.type} ${v.name}${v.many ? `[${v.many}]` : ''};`).join(' ')} };\n`
      : '',
    head = `#version 450 core\n${flags}${CAMERA}${block}${pictures.map((_, i) => placeOf(i)).join('')}`,
    lists = values.filter((v) => v.many),
    look = (t: string, vertex: boolean) => reads(inFours(t, lists), pictures, vertex)
  // what a corner is made of: our own numbers, and those three.js adds without a word
  for (const [name, type] of Object.entries(KNOWN))
    if (
      uses(V.text, name) &&
      !V.inputs.some((i) => i.name === name) &&
      (!name.startsWith('instance') || s.instanced)
    )
      V.inputs.push({ name, type, many: 0 })
  let place = 0
  const inputs: Input[] = [],
    lines = V.inputs.map((i) => {
      inputs.push({ name: i.name, type: i.type, place })
      if (i.type !== 'mat4') return `layout(location = ${place++}) in ${i.type} ${i.name};`
      const four = [0, 1, 2, 3].map((k) => `layout(location = ${place++}) in vec4 ${i.name}_${k};`)
      return `${four.join(' ')}\n#define ${i.name} mat4(${[0, 1, 2, 3].map((k) => `${i.name}_${k}`).join(', ')})`
    }),
    pass = V.varyings.map((v, i) => ({ ...v, i })),
    corner = pass.length
  const vertex = `${head}${lines.join('\n')}
${pass.map((v) => `layout(location = ${v.i}) out ${v.type} ${v.name};`).join('\n')}
${s.points ? `layout(location = ${corner}) out vec2 onPoint;\nfloat pointSize;` : ''}
${look(V.text, true)
  .replace(/\bgl_PointSize\b/g, 'pointSize')
  .replace(/\bvoid\s+main\s*\(\s*\)/, 'void place()')}
void main(){ ${s.points ? 'pointSize = 1.0; ' : ''}place();
${
  s.points
    ? `int q = int(gl_VertexIndex); vec2 c = vec2(q == 1 || q == 2 || q == 4 ? 1.0 : 0.0, q == 2 || q == 4 || q == 5 ? 1.0 : 0.0);
  onPoint = vec2(c.x, 1.0 - c.y); gl_Position.xy += (c * 2.0 - 1.0) * pointSize / paper.xy * gl_Position.w;`
    : ''
}
  gl_Position.z = (gl_Position.z + gl_Position.w) * 0.5; }
`
  const fragment = `${head}${F.varyings
    .map((v) => {
      const p = pass.find((q) => q.name === v.name)
      if (!p) throw new Error(`${v.name} is never handed on`)
      return `layout(location = ${p.i}) in ${v.type} ${v.name};`
    })
    .join('\n')}
${s.points ? `layout(location = ${corner}) in vec2 onPoint;` : ''}
layout(location = 0) out vec4 paint_;
${SCREEN}
${look(F.text, false)
  .replace(/#include\s*<tonemapping_fragment>/g, '')
  .replace(/#include\s*<colorspace_fragment>/g, 'paint_ = toScreen(paint_);')
  .replace(/\bgl_FragColor\b/g, 'paint_')
  .replace(/\bgl_PointCoord\b/g, 'onPoint')}
`
  return { vertex, fragment, values, bytes, inputs, pictures }
}
