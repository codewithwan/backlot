struct Screen { size: vec2f, scale: f32, sheet: f32 }
@group(0) @binding(0) var<uniform> screen: Screen;
@group(0) @binding(1) var letters: texture_2d<f32>;
@group(0) @binding(2) var pictures: texture_2d<f32>;
@group(0) @binding(3) var smooth_: sampler;

struct Quad {
  @location(0) at: vec4f, @location(1) turn: vec4f, @location(2) push: vec4f, @location(3) clip: vec4f, @location(4) round: vec4f,
  @location(5) color: vec4f, @location(6) color2: vec4f, @location(7) more: vec4f, @location(8) kind: vec4f, @location(9) sheet: vec4f,
  @location(10) arc: vec4f,
}
struct Out {
  @builtin(position) p: vec4f, @location(0) at: vec2f, @location(1) onScreen: vec2f,
  @location(2) @interpolate(flat) size: vec2f, @location(3) @interpolate(flat) clip: vec4f, @location(4) @interpolate(flat) round: vec4f,
  @location(5) @interpolate(flat) color: vec4f, @location(6) @interpolate(flat) color2: vec4f, @location(7) @interpolate(flat) more: vec4f,
  @location(8) @interpolate(flat) kind: vec4f, @location(9) @interpolate(flat) sheet: vec4f, @location(10) @interpolate(flat) arc: vec4f,
}
@vertex fn place(q: Quad, @builtin(vertex_index) i: u32) -> Out {
  var corners = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1));
  let c = corners[i];
  // room around it for the soft edge
  var pad = 1.0;
  if (q.kind.x == 2.0) { pad = q.kind.y + 1.0; }
  if (q.kind.x >= 4.0) { pad = 0.0; }
  let at = c * (q.at.zw + 2.0 * pad) - pad;
  var p = q.at.xy + at;
  // letters that lean
  if (q.kind.x == 5.0) { p.x += q.kind.w * (q.at.w * 0.8 - at.y); }
  let s = vec2f(q.turn.x * p.x + q.turn.z * p.y, q.turn.y * p.x + q.turn.w * p.y) + q.push.xy;
  var o: Out;
  o.p = vec4f(s.x / screen.size.x * 2.0 - 1.0, 1.0 - s.y / screen.size.y * 2.0, 0.0, 1.0);
  o.at = at; o.onScreen = s; o.size = q.at.zw; o.clip = q.clip; o.round = q.round; o.color = q.color; o.color2 = q.color2;
  o.more = q.more; o.kind = q.kind; o.sheet = q.sheet; o.arc = q.arc;
  return o;
}
/// How far a point is outside a box with round corners (top left, top right, bottom right, bottom left).
fn outside(p: vec2f, size: vec2f, round: vec4f) -> f32 {
  let c = p - size * 0.5;
  let r = select(select(round.x, round.w, c.y > 0.0), select(round.y, round.z, c.y > 0.0), c.x > 0.0);
  let q = abs(c) - size * 0.5 + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2f(0.0))) - r;
}
fn edge(d: f32, w: f32) -> f32 { return clamp(0.5 - d / w, 0.0, 1.0); }

@fragment fn paint(o: Out) -> @location(0) vec4f {
  let w = max(length(fwidth(o.at)) * 0.7071, 1e-4);
  let d = outside(o.at, o.size, o.round);
  let round_ = o.at - o.size * 0.5;
  let turned = degrees(atan2(round_.x, -round_.y)) + 360.0;
  let sheet = (o.sheet.xy + clamp(o.at / o.size, vec2f(0.0), vec2f(1.0)) * o.sheet.zw) / screen.sheet;
  let letter = textureSample(letters, smooth_, sheet).r;
  let picture = textureSample(pictures, smooth_, sheet);
  var c = o.color;
  if (any(o.onScreen < o.clip.xy) || any(o.onScreen > o.clip.zw)) { discard; }
  if (o.arc.y > o.arc.x) { let a = (turned - o.arc.x) % 90.0; if (a > o.arc.y - o.arc.x) { discard; } }
  switch u32(o.kind.x) {
    case 1u {
      if (o.more.x > 1.5) {
        c = mix(o.color2, o.color, edge(o.at.x - o.more.y - o.more.z * o.size.x, w));
      } else if (o.more.x > 0.5) {
        let a = radians(o.more.y); let dir = vec2f(sin(a), -cos(a));
        let long = abs(dir.x) * o.size.x + abs(dir.y) * o.size.y;
        let t = dot(round_, dir) / long + 0.5;
        c = mix(o.color, o.color2, clamp((t - o.more.z) / max(o.more.w - o.more.z, w / long), 0.0, 1.0));
      }
      c.a *= edge(d, w);
    }
    case 2u { let b = max(o.kind.y, w); c.a *= 1.0 - smoothstep(-b, b, d); }
    case 3u {
      let p = o.at - o.more.xy;
      let i = outside(p - o.more.w, o.size - 2.0 * o.more.w, max(o.round - o.more.w, vec4f(0.0)));
      let b = max(o.more.z, w * 0.5);
      c.a *= smoothstep(-b, b, i) * edge(d, w);
    }
    case 4u {
      // the hole inside: as large as the box without its edges
      let hole = vec2f(o.size.x - o.more.y - o.more.w, o.size.y - o.more.x - o.more.z);
      let i = outside(o.at - vec2f(o.more.w, o.more.x), hole, max(o.round - max(max(o.more.x, o.more.y), max(o.more.z, o.more.w)), vec4f(0.0)));
      // what the box has more than its hole: a side without an edge gives nothing, also where it falls between two points
      c.a *= max(edge(d, w) - edge(i, w), 0.0);
    }
    case 5u {
      // distance to the edge of the letter, in points of the sheet
      let far = (0.5 - letter) * 20.0 - o.kind.y;
      c.a *= edge(far * o.kind.z, w);
    }
    default {
      c = vec4f(picture.rgb * o.color.r, picture.a * o.color.a);
      if (any(o.round > vec4f(0.0))) { c.a *= edge(d, w); }
    }
  }
  if (c.a <= 0.002) { discard; }
  return c;
}
