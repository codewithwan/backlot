/** One small shader for all materials of three.js, understood by a browser and by our own engine. Only what a thing uses stands in the text. */
import { LAMPS, SHADES, SUNS } from './light'

/** What a thing and its material make use of. */
export type Kind = {
  map: boolean
  corners: boolean
  copies: boolean
  lit: boolean
  flat: boolean
  points: boolean
  sprite: boolean
  /** Bones, 0 for none. */ bones: number
  normals: boolean
  /** Roughness and metal in one picture. */ rough: boolean
  glow: boolean
  /** Dark in its corners. */ ao: boolean
  /** Surroundings that can be seen in it. */ env: boolean
  /** Shadows fall on it. */ shade: boolean
  mirror: boolean
  /** Nothing but the shadow that falls on it: THREE.ShadowMaterial. */ only: boolean
  /** Light goes a little way into it, see kit/surface.ts. */ soft: boolean
  /** Its edge catches light. */ rim: boolean
}
/** The curve of a film (ACES, as Narkowicz fitted it): bright things glow out softly instead of being cut off, dark ones keep their depth. */
export const FILM = `vec3 filmed(vec3 c) {
  vec3 x = max(c, vec3(0.0)) * uFilm.y;
  return uFilm.x > 0.0 ? mix(c, clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), uFilm.x) : c;
}
vec3 unfilmed(vec3 y) {
  y = clamp(y, 0.0, 1.0);
  vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y, x = (sqrt(max(b * b + 0.56 * a * y, vec3(0.0))) - b) / (2.0 * a);
  return uFilm.x > 0.0 ? mix(y, x / uFilm.y, uFilm.x) : y;
}`
const BONES = (n: number) => `
uniform vec4 uBones[${n * 3}];
vec4 rowOf(int k) {
  return uBones[int(skinIndex.x) * 3 + k] * skinWeight.x + uBones[int(skinIndex.y) * 3 + k] * skinWeight.y
    + uBones[int(skinIndex.z) * 3 + k] * skinWeight.z + uBones[int(skinIndex.w) * 3 + k] * skinWeight.w;
}`
/** Bones say at once where something is in the world. */
const PLACE = (k: Kind) =>
  k.bones
    ? `vec4 a = rowOf(0), b = rowOf(1), d = rowOf(2), o = vec4(position, 1.0);
  vec4 p = vec4(dot(a, o), dot(b, o), dot(d, o), 1.0);`
    : `mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vec4 p = m * vec4(${k.sprite ? 'vec3(0.0)' : 'position'}, 1.0);`
const NORMAL = (k: Kind) =>
  k.points || k.sprite || (!k.lit && !k.only) || k.flat
    ? 'vec3(0.0, 1.0, 0.0)'
    : k.bones
      ? 'vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(d.xyz, normal))'
      : 'mat3(m) * normal'
const pictured = (k: Kind) => k.map || k.normals || k.rough || k.glow || k.ao
export const vertex = (k: Kind) => `
uniform float uSize; uniform vec4 uMapAt; uniform vec4 uTurn;
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec3 vTint;${k.bones ? BONES(k.bones) : ''}
void main() {
  ${PLACE(k)}
  vNormal = ${NORMAL(k)};
  vUv = ${pictured(k) && !k.points ? 'uv * uMapAt.zw + uMapAt.xy' : 'vec2(0.0)'};
  vTint = vec3(1.0)${k.corners ? ' * color.rgb' : ''}${k.copies ? ' * instanceColor' : ''};
  vec4 q = viewMatrix * p;${
    k.sprite
      ? `
  vec2 wide = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)), s = (position.xy - uTurn.zw) * wide;
  q.xy += vec2(uTurn.x * s.x - uTurn.y * s.y, uTurn.y * s.x + uTurn.x * s.y) * (uSize < 0.0 ? -q.z : 1.0);`
      : ''
  }
  vAt = p.xyz;
  gl_Position = projectionMatrix * q;
  ${k.points ? 'gl_PointSize = uSize < 0.0 ? -uSize : uSize * 400.0 / max(0.1, -q.z);' : ''}
}`
/** Sixteen looks at what the light saw, weighed so that the edge moves smoothly. Numbers in colours may not be mixed, so each is read by itself. */
const SHADE = `
uniform sampler2D uShade; uniform vec2 uShadeWide; uniform vec4 uShadeTo[${SHADES * 4}]; uniform vec4 uShadeIn[${SHADES}]; uniform vec4 uShadeHow[${SHADES}];
float isFree(ivec2 t, float z) {
  return step(z, dot(texelFetch(uShade, t, 0), vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)));
}
float shaded(float which, vec3 n, vec3 l) {
  if (which < -0.5) return 1.0;
  int k = int(which + 0.5);
  vec4 how = uShadeHow[k], part = uShadeIn[k];
  vec4 c0 = uShadeTo[k * 4], c1 = uShadeTo[k * 4 + 1], c2 = uShadeTo[k * 4 + 2], c3 = uShadeTo[k * 4 + 3];
  float lean = clamp(dot(n, l), 0.0, 1.0), deep = dot(vec4(c0.w, c1.w, c2.w, c3.w), vec4(vAt, 1.0));
  vec3 at = vAt + n * how.x * (how.z < 0.0 ? deep : 1.0) * (0.35 + sqrt(1.0 - lean * lean));
  vec4 q = c0 * at.x + c1 * at.y + c2 * at.z + c3;
  if (q.w <= 0.0) return 1.0;
  vec3 s = q.xyz / q.w;
  vec2 rim = min(s.xy, 1.0 - s.xy);
  float edge = smoothstep(0.0, 0.03, min(rim.x, rim.y)) * step(s.z, 1.0);
  if (edge <= 0.0) return 1.0;
  vec2 spot = (part.xy + s.xy * part.zw) * uShadeWide - 0.5, f = fract(spot);
  ivec2 t = ivec2(floor(spot));
  float free = 0.0, z = s.z - how.y;
  for (int j = 0; j < 4; j++) {
    float wy = j == 0 ? 1.0 - f.y : j == 3 ? f.y : 1.0;
    for (int i = 0; i < 4; i++) {
      float wx = i == 0 ? 1.0 - f.x : i == 3 ? f.x : 1.0;
      ivec2 by = ivec2(floor((vec2(float(i), float(j)) - 1.0) * how.w + 0.5));
      free += wx * wy * isFree(t + by, z);
    }
  }
  free /= 9.0;
  if (uSteps > 0.5) free = smoothstep(0.35, 0.65, free);
  return 1.0 - (1.0 - free) * edge * abs(how.z);
}`
/** Light that goes in bleeds past the line where it would end, red the furthest, and so does the edge of the shadow a shape throws on itself. */
const SOFT = (
  k: Kind,
) => `float bent = dot(n, uSunTo[i].xyz), d = max(0.0, bent), free = ${k.shade ? 'shaded(uSunTo[i].w, skin, uSunTo[i].xyz)' : '1.0'};
    vec3 deep = uSoft.rgb * uSoft.w${k.rough ? ' * worn.r' : ''}, bleed = clamp((vec3(bent) + deep) / (1.0 + deep), 0.0, 1.0);
    light += uSunOf[i] * bleed * mix(vec3(free), vec3(1.0), deep * smoothstep(0.35, -0.1, bent));
    d *= free;`
const LIT = (k: Kind) => `
  vec3 bare = c.rgb * (1.0 - metal * 0.7), gloss = mix(vec3(0.04), c.rgb, metal);
  float sharp = exp2(mix(9.0, 1.0, rough)), shiny = (1.0 - rough) * (1.0 - rough);
  ${
    k.env
      ? `float side = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 5.0);
  vec3 light = uAir + mix(uGround, uSky, n.y * 0.5 + 0.5) + around(n, 1.0) * 3.14159,
    spark = around(reflect(-eye, n), rough) * 3.14159 * (gloss + (max(vec3(1.0 - rough), gloss) - gloss) * side);`
      : 'vec3 light = uAir + mix(uGround, uSky, n.y * 0.5 + 0.5), spark = light * gloss * shiny;'
  }
  ${k.ao ? 'float hollow = mix(1.0, texture2D(uAoMap, vUv).r, uDepth.y); light *= hollow; spark *= hollow;' : ''}
  for (int i = 0; i < ${SUNS}; i++) {
    ${
      k.soft
        ? SOFT(k)
        : `float d = stepped(max(0.0, dot(n, uSunTo[i].xyz)))${k.shade ? ' * shaded(uSunTo[i].w, skin, uSunTo[i].xyz)' : ''};
    light += uSunOf[i] * d;`
    }
    spark += uSunOf[i] * gloss * shiny * 4.0 * pow(max(0.0, dot(n, normalize(uSunTo[i].xyz + eye))), sharp) * ${k.shade ? 'd' : 'step(0.001, d)'};
  }
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 way = uLampAt[i].xyz - vAt;
    float far = length(way), fall = clamp(1.0 - pow(far / uLampAt[i].w, 4.0), 0.0, 1.0);
    vec3 l = way / max(0.001, far);
    float cone = uLampTo[i].w < -1.5 ? 1.0 : smoothstep(uLampTo[i].w, uLampCone[i].x, dot(l, uLampTo[i].xyz));
    float d = stepped(max(0.0, dot(n, l))) * fall * fall * cone / max(0.01, far * far);
    ${k.shade ? 'if (d > 0.0001) d *= shaded(uLampCone[i].y, skin, l);' : ''}
    light += uLampOf[i] * d;
  }
  c.rgb = bare * light / 3.14159 + spark / 3.14159;${
    k.rim
      ? '\n  c.rgb += uRim.rgb * pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), uRim.w) * (0.35 + 0.65 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0));'
      : ''
  }`
/** Small bumps from a picture, without anything more than the shape and its uv. */
const BUMPS = `
  vec3 px = dFdx(vAt), py = dFdy(vAt), dent = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
  vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  dent.xy *= uBump;
  vec3 along = cross(py, n), across = cross(n, px), tx = along * ux.x + across * uy.x, ty = along * ux.y + across * uy.y;
  float wide = max(dot(tx, tx), dot(ty, ty)), turned = dot(cross(px, py), n) < 0.0 ? -1.0 : 1.0;
  if (wide > 0.0) n = normalize((tx * dent.x + ty * dent.y) * turned * inversesqrt(wide) + n * dent.z);`
const AROUND = `
uniform sampler2D uEnv; uniform vec2 uEnvHow;
vec3 around(vec3 d, float blur) {
  vec2 e = vec2((abs(d.x) + abs(d.z) < 0.00001 ? 0.0 : atan(d.z, d.x)) * 0.1591549 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.3183099 + 0.5);
  return pow(texture2DLodEXT(uEnv, e, max(0.0, uEnvHow.x - 2.0) * sqrt(blur)).rgb, vec3(2.2)) * uEnvHow.y;
}`
const MIRROR = `
  vec4 there = uMirrorTo * vec4(vAt, 1.0);
  vec2 back = there.xy / there.w, wave = vec2(sin(vAt.x * 3.1 + uMirrorHow.z * 1.7) + sin(vAt.z * 5.3 - uMirrorHow.z * 1.1), sin(vAt.z * 4.3 + uMirrorHow.z * 1.3) + sin(vAt.x * 6.7 + uMirrorHow.z * 0.9));
  back += wave * uMirrorHow.y * 0.01;
  vec3 seen = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    vec2 by = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * rough * 0.008;
    seen += pow(texture2D(uMirror, clamp(back + by, 0.001, 0.999)).rgb, vec3(2.2)) / 9.0;
  }
  // what a mirror shows went through the film already
  seen = unfilmed(seen);
  c.rgb = mix(c.rgb, seen, uMirrorHow.x * mix(0.45, 1.0, pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.0)));`
const PICTURES = (k: Kind) =>
  [
    k.map && 'uniform sampler2D uMap;',
    k.normals && 'uniform sampler2D uNormalMap; uniform vec2 uBump;',
    k.rough && 'uniform sampler2D uRoughMap;',
    k.glow && 'uniform sampler2D uGlowMap;',
    k.ao && 'uniform sampler2D uAoMap;',
    k.mirror && 'uniform sampler2D uMirror; uniform mat4 uMirrorTo; uniform vec4 uMirrorHow;',
    k.env && AROUND,
    k.shade && SHADE,
  ]
    .filter(Boolean)
    .join('\n')
/** A flat side is worked out from the picture, whose rows count the other way in our engine: it always looks at the eye. */
const SKIN = (k: Kind) => `
  // a side seen from its edge may have no direction at all: one such point would shine through the whole picture
  vec3 n = ${k.flat ? 'cross(dFdx(vAt), dFdy(vAt))' : 'vNormal'};
  n = dot(n, n) > 0.0 ? n * inversesqrt(dot(n, n)) : vec3(0.0, 1.0, 0.0);
  ${k.flat ? 'if (dot(n, cameraPosition - vAt) < 0.0) n = -n;' : 'if (!gl_FrontFacing) n = -n;'}
  vec3 eye = normalize(cameraPosition - vAt), skin = n;
  float rough = uRough, metal = uMetal;
  ${k.rough ? 'vec4 worn = texture2D(uRoughMap, vUv); rough *= mix(1.0, worn.g, uDepth.z); metal *= mix(1.0, worn.b, uDepth.w);' : ''}${k.normals ? BUMPS : ''}${LIT(k)}`
export const fragment = (k: Kind) => `
uniform vec3 uColor; uniform vec3 uGlow; uniform float uAlpha; uniform float uCut; uniform float uRough; uniform float uMetal; uniform float uSteps; uniform vec4 uDepth;
uniform vec3 uAir; uniform vec3 uSky; uniform vec3 uGround; uniform vec4 uSunTo[${SUNS}]; uniform vec3 uSunOf[${SUNS}];
uniform vec4 uLampAt[${LAMPS}]; uniform vec3 uLampOf[${LAMPS}]; uniform vec4 uLampTo[${LAMPS}]; uniform vec2 uLampCone[${LAMPS}]; uniform vec3 uFog; uniform vec3 uFar; uniform vec2 uFilm;${k.soft ? ' uniform vec4 uSoft;' : ''}${k.rim ? ' uniform vec4 uRim;' : ''}
varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying vec3 vTint;
${PICTURES(k)}
${FILM}
float stepped(float d) { return uSteps > 0.5 ? floor(d * uSteps + 0.5) / uSteps : d; }
void main() {
  vec4 c = vec4(uColor * vTint, uAlpha);
  ${k.map ? `vec4 t = texture2D(uMap, ${k.points ? 'gl_PointCoord' : 'vUv'}); c *= vec4(pow(t.rgb, vec3(2.2)), t.a);` : ''}
  ${k.only ? 'c.a *= 1.0 - shaded(uSunTo[0].w, normalize(vNormal), uSunTo[0].xyz);' : ''}
  if (c.a <= uCut) discard;${k.lit ? SKIN(k) : ''}${k.lit && k.mirror ? MIRROR : ''}
  c.rgb += uGlow${k.glow ? ' * pow(texture2D(uGlowMap, vUv).rgb, vec3(2.2))' : ''};
  float away = distance(cameraPosition, vAt), hid = uFar.z > 0.0 ? 1.0 - exp(-uFar.z * uFar.z * away * away) : uFar.y > 0.0 ? smoothstep(uFar.x, uFar.y, away) : 0.0;
  c.rgb = mix(c.rgb, uFog, hid);
  if (uDepth.x > 0.5) c.rgb = filmed(c.rgb);
  gl_FragColor = c;
  #include <colorspace_fragment>
}`
/** The same shape, coloured by how far away it is: what a light sees. */
export const distances = (f: string) =>
  f.replace(/void\s+main\s*\(\s*\)/, 'void coloured()') +
  `
void main() {
  coloured();
  vec4 e = fract(min(gl_FragCoord.z, 0.999999) * vec4(1.0, 255.0, 65025.0, 16581375.0));
  gl_FragColor = e - e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
}`
