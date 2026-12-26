//! The soft light of a film: whatever is bright shines a little into its surroundings, and the corners are a little darker.
//! The world is drawn into a picture of its own first; the menus come on top of the finished one and never glow.
use super::{DEPTH, Gpu, Layers, SAMPLES};

const STEPS: usize = 5;
const SOFT: wgpu::TextureFormat = wgpu::TextureFormat::Rgba16Float;
const CODE: &str = r"
@group(0) @binding(0) var picture: texture_2d<f32>;
@group(0) @binding(1) var how: sampler;
@group(0) @binding(2) var light: texture_2d<f32>;
@group(0) @binding(3) var<uniform> look: vec4f;
struct Spot { @builtin(position) at: vec4f, @location(0) uv: vec2f };
@vertex fn whole(@builtin(vertex_index) i: u32) -> Spot {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Spot(vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0), p);
}
fn read(uv: vec2f) -> vec3f { return textureSampleLevel(picture, how, uv, 0.0).rgb; }
fn four(uv: vec2f, by: f32) -> vec3f {
  let d = by / vec2f(textureDimensions(picture));
  return (read(uv + d) + read(uv - d) + read(uv + vec2f(d.x, -d.y)) + read(uv + vec2f(-d.x, d.y))) * 0.25;
}
@fragment fn bright(s: Spot) -> @location(0) vec4f {
  let c = four(s.uv, 1.0); let g = max(c.r, max(c.g, c.b));
  return vec4f(c * smoothstep(0.72, 1.0, g), 1.0);
}
@fragment fn smaller(s: Spot) -> @location(0) vec4f { return vec4f(read(s.uv) * 0.2 + four(s.uv, 1.5) * 0.8, 1.0); }
@fragment fn larger(s: Spot) -> @location(0) vec4f { return vec4f(read(s.uv) * 0.4 + four(s.uv, 1.0) * 0.6, 1.0); }
@fragment fn finish(s: Spot) -> @location(0) vec4f {
  let c = read(s.uv); let b = textureSampleLevel(light, how, s.uv, 0.0).rgb * (look.x * 0.14); let o = (s.uv - 0.5) * vec2f(1.0, 0.86);
  let q = 1.0 - (1.0 - c) * (1.0 - min(b, vec3f(1.0)));
  return vec4f(q * (1.0 - look.y * smoothstep(0.2, 0.62, dot(o, o) * 1.6)), 1.0);
}
";
pub struct Glow {
    layout: wgpu::BindGroupLayout,
    bright: wgpu::RenderPipeline,
    smaller: wgpu::RenderPipeline,
    larger: wgpu::RenderPipeline,
    finish: wgpu::RenderPipeline,
    sampler: wgpu::Sampler,
    look: wgpu::Buffer,
    sized: Option<Sized>,
}
/// What depends on how large the window is.
struct Sized {
    size: (u32, u32),
    /// Only when the world is drawn finer or coarser than the window.
    layers: Option<Layers>,
    scene: wgpu::TextureView,
    steps: Vec<wgpu::TextureView>,
    /// What each pass reads: the scene, then every smaller picture; and for the end the scene with the light.
    groups: Vec<wgpu::BindGroup>,
    last: wgpu::BindGroup,
}
impl Glow {
    pub fn new(g: &Gpu) -> Self {
        let d = &g.device;
        let code = d.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(CODE.into()) });
        let entry = |binding, ty| wgpu::BindGroupLayoutEntry { binding, visibility: wgpu::ShaderStages::FRAGMENT, ty, count: None };
        let picture = wgpu::BindingType::Texture {
            sample_type: wgpu::TextureSampleType::Float { filterable: true },
            view_dimension: wgpu::TextureViewDimension::D2,
            multisampled: false,
        };
        let number = wgpu::BindingType::Buffer { ty: wgpu::BufferBindingType::Uniform, has_dynamic_offset: false, min_binding_size: None };
        let layout = d.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
            label: None,
            entries: &[entry(0, picture), entry(1, wgpu::BindingType::Sampler(wgpu::SamplerBindingType::Filtering)), entry(2, picture), entry(3, number)],
        });
        let all = d.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor { label: None, bind_group_layouts: &[Some(&layout)], immediate_size: 0 });
        let pipe = |name: &str, format, add: bool, last: bool| {
            let one = wgpu::BlendComponent { src_factor: wgpu::BlendFactor::One, dst_factor: wgpu::BlendFactor::One, operation: wgpu::BlendOperation::Add };
            d.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
                label: None,
                layout: Some(&all),
                vertex: wgpu::VertexState { module: &code, entry_point: Some("whole"), compilation_options: Default::default(), buffers: &[] },
                primitive: Default::default(),
                depth_stencil: last.then(|| wgpu::DepthStencilState {
                    format: DEPTH,
                    depth_write_enabled: Some(false),
                    depth_compare: Some(wgpu::CompareFunction::Always),
                    stencil: Default::default(),
                    bias: Default::default(),
                }),
                multisample: wgpu::MultisampleState { count: if last { SAMPLES } else { 1 }, ..Default::default() },
                fragment: Some(wgpu::FragmentState {
                    module: &code,
                    entry_point: Some(name),
                    compilation_options: Default::default(),
                    targets: &[Some(wgpu::ColorTargetState {
                        format,
                        blend: add.then_some(wgpu::BlendState { color: one, alpha: one }),
                        write_mask: wgpu::ColorWrites::ALL,
                    })],
                }),
                multiview_mask: None,
                cache: None,
            })
        };
        Self {
            bright: pipe("bright", SOFT, false, false),
            smaller: pipe("smaller", SOFT, false, false),
            larger: pipe("larger", SOFT, true, false),
            finish: pipe("finish", g.config.format, false, true),
            sampler: d.create_sampler(&wgpu::SamplerDescriptor {
                mag_filter: wgpu::FilterMode::Linear,
                min_filter: wgpu::FilterMode::Linear,
                ..Default::default()
            }),
            look: d.create_buffer(&wgpu::BufferDescriptor {
                label: None,
                size: 16,
                usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST,
                mapped_at_creation: false,
            }),
            layout,
            sized: None,
        }
    }
    /// How strong it is this time: light and corners, each 0 to 1. `scale` = size of the world against that of the window.
    pub fn ready(&mut self, g: &Gpu, light: f32, edge: f32, scale: f32) {
        g.queue.write_buffer(&self.look, 0, bytemuck::cast_slice(&[light, edge, 0.0, 0.0]));
        let whole = (g.config.width, g.config.height);
        let most = g.device.limits().max_texture_dimension_2d;
        let of = |n: u32| ((n as f32 * scale).round() as u32).clamp(1, most);
        let size = (of(whole.0), of(whole.1));
        if self.sized.as_ref().is_some_and(|s| s.size == size) {
            return;
        }
        let scene = g.picture(size.0, size.1, g.config.format);
        let steps: Vec<_> = (1..=STEPS as u32).map(|k| g.picture(size.0 >> k, size.1 >> k, SOFT)).collect();
        // a pass may not read what it writes: the second place is only read at the very end
        let group = |from: &wgpu::TextureView, light: &wgpu::TextureView| {
            g.device.create_bind_group(&wgpu::BindGroupDescriptor {
                label: None,
                layout: &self.layout,
                entries: &[
                    wgpu::BindGroupEntry { binding: 0, resource: wgpu::BindingResource::TextureView(from) },
                    wgpu::BindGroupEntry { binding: 1, resource: wgpu::BindingResource::Sampler(&self.sampler) },
                    wgpu::BindGroupEntry { binding: 2, resource: wgpu::BindingResource::TextureView(light) },
                    wgpu::BindGroupEntry { binding: 3, resource: self.look.as_entire_binding() },
                ],
            })
        };
        let groups = std::iter::once(&scene).chain(&steps).map(|v| group(v, v)).collect();
        self.sized = Some(Sized { size, layers: (size != whole).then(|| g.layers_of(size.0, size.1)), last: group(&scene, &steps[0]), scene, steps, groups });
    }
    /// Where the world is drawn, how large that is, and layers of its own if it needs them.
    pub fn scene(&self) -> (&wgpu::TextureView, (u32, u32), Option<&Layers>) {
        let s = self.sized.as_ref().expect("made ready");
        (&s.scene, s.size, s.layers.as_ref())
    }
    /// Smaller and smaller pictures of what is bright, and back again, each laid over the next larger one.
    pub fn blur(&self, enc: &mut wgpu::CommandEncoder) {
        let s = self.sized.as_ref().expect("made ready");
        let mut go = |pipe: &wgpu::RenderPipeline, from: usize, to: usize, keep: bool| {
            let load = if keep { wgpu::LoadOp::Load } else { wgpu::LoadOp::Clear(wgpu::Color::BLACK) };
            let mut pass = enc.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                    view: &s.steps[to],
                    depth_slice: None,
                    resolve_target: None,
                    ops: wgpu::Operations { load, store: wgpu::StoreOp::Store },
                })],
                ..Default::default()
            });
            pass.set_pipeline(pipe);
            pass.set_bind_group(0, &s.groups[from], &[]);
            pass.draw(0..3, 0..1);
        };
        for k in 0..STEPS {
            go(if k == 0 { &self.bright } else { &self.smaller }, k, k, false);
        }
        for k in (0..STEPS - 1).rev() {
            go(&self.larger, k + 2, k, true);
        }
    }
    /// The finished world, as the first thing in the picture that is shown.
    pub fn finish(&self, pass: &mut wgpu::RenderPass) {
        pass.set_pipeline(&self.finish);
        pass.set_bind_group(0, &self.sized.as_ref().expect("made ready").last, &[]);
        pass.draw(0..3, 0..1);
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn the_shader_can_be_read() {
        wgpu::naga::front::wgsl::parse_str(super::CODE).unwrap();
    }
}
