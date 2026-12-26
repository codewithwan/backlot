// The splash of a game that brings none of its own: its logo on its own colour, dim at first and lit from the left as more gets ready.
struct Look {
  size: vec2f,
  time: f32,
  /** 0 = nothing is ready yet, 1 = everything. */ done: f32,
  /** 0 = here, 1 = gone. */ leave: f32,
  /** Width against height. */ logo: f32,
  mark: f32,
  free: f32,
  back: vec4f,
};
@group(0) @binding(0) var<uniform> look: Look;
@group(0) @binding(1) var how: sampler;
@group(0) @binding(2) var name: texture_2d<f32>;
@group(0) @binding(3) var mark: texture_2d<f32>;
struct Spot { @builtin(position) at: vec4f, @location(0) uv: vec2f };
@vertex fn whole(@builtin(vertex_index) i: u32) -> Spot {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Spot(vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0), p);
}
@fragment fn paint(s: Spot) -> @location(0) vec4f {
  let wide = look.size.x / look.size.y;
  let here = 1.0 - pow(1.0 - clamp(look.time / 0.6, 0.0, 1.0), 3.0);
  var c = look.back.rgb;
  let w = min(wide * 0.5, 0.5 * look.logo);
  let q = ((s.uv - 0.5) * vec2f(wide, 1.0)) / vec2f(w, w / look.logo) + 0.5;
  let letter = textureSampleLevel(name, how, clamp(q, vec2f(0.0), vec2f(1.0)), 0.0);
  // the second drawing is not used here, but every shader is handed the same things
  let none = textureSampleLevel(mark, how, vec2f(0.0), 0.0).a * 0.0;
  if (all(q > vec2f(0.0)) && all(q < vec2f(1.0))) {
    let lit = 1.0 - smoothstep(look.done * 1.1 - 0.06, look.done * 1.1, q.x);
    let ink = letter * mix(0.28, 1.0, lit) * here;
    c = c * (1.0 - ink.a) + ink.rgb;
  }
  return vec4f(c, 1.0) * (1.0 - look.leave) + none;
}
