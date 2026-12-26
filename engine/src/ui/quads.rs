//! Draws the menus: every box, edge, shadow, letter and picture is one rectangle, and all of them go to the card together.
use super::{Ui, atlas::SHEET};
use crate::gpu::{DEPTH, Gpu, SAMPLES};
use bytemuck::{Pod, Zeroable};

pub mod kind {
    pub const BOX: f32 = 1.0;
    pub const SHADOW: f32 = 2.0;
    pub const INNER: f32 = 3.0;
    pub const EDGE: f32 = 4.0;
    pub const LETTER: f32 = 5.0;
    pub const PICTURE: f32 = 6.0;
}
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable, Default)]
pub struct Quad {
    pub at: [f32; 4],
    pub turn: [f32; 4],
    pub push: [f32; 4],
    pub clip: [f32; 4],
    pub round: [f32; 4],
    pub color: [f32; 4],
    pub color2: [f32; 4],
    pub more: [f32; 4],
    pub kind: [f32; 4],
    pub sheet: [f32; 4],
    pub arc: [f32; 4],
}
const WORDS: usize = size_of::<Quad>() / 16;
pub struct Press {
    pipe: wgpu::RenderPipeline,
    group: wgpu::BindGroup,
    screen: wgpu::Buffer,
    quads: wgpu::Buffer,
    letters: wgpu::Texture,
    pictures: wgpu::Texture,
}

fn sheet(d: &wgpu::Device, format: wgpu::TextureFormat) -> wgpu::Texture {
    d.create_texture(&wgpu::TextureDescriptor {
        label: Some("sheet"),
        size: wgpu::Extent3d { width: SHEET, height: SHEET, depth_or_array_layers: 1 },
        mip_level_count: 1,
        sample_count: 1,
        dimension: wgpu::TextureDimension::D2,
        format,
        usage: wgpu::TextureUsages::TEXTURE_BINDING | wgpu::TextureUsages::COPY_DST,
        view_formats: &[],
    })
}
fn numbers(d: &wgpu::Device, size: u64, usage: wgpu::BufferUsages) -> wgpu::Buffer {
    d.create_buffer(&wgpu::BufferDescriptor { label: None, size, usage: usage | wgpu::BufferUsages::COPY_DST, mapped_at_creation: false })
}
fn pipe(gpu: &Gpu) -> wgpu::RenderPipeline {
    let d = &gpu.device;
    let module = d.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(include_str!("quads.wgsl").into()) });
    let attributes: Vec<_> = (0..WORDS as u32)
        .map(|i| wgpu::VertexAttribute { format: wgpu::VertexFormat::Float32x4, offset: i as u64 * 16, shader_location: i })
        .collect();
    let part = |src_factor, dst_factor| wgpu::BlendComponent { src_factor, dst_factor, operation: wgpu::BlendOperation::Add };
    use wgpu::BlendFactor::{One, OneMinusSrcAlpha, SrcAlpha};
    d.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
        label: None,
        layout: None,
        vertex: wgpu::VertexState {
            module: &module,
            entry_point: Some("place"),
            compilation_options: Default::default(),
            buffers: &[Some(wgpu::VertexBufferLayout {
                array_stride: size_of::<Quad>() as u64,
                step_mode: wgpu::VertexStepMode::Instance,
                attributes: &attributes,
            })],
        },
        primitive: Default::default(),
        depth_stencil: Some(wgpu::DepthStencilState {
            format: DEPTH,
            depth_write_enabled: Some(false),
            depth_compare: Some(wgpu::CompareFunction::Always),
            stencil: Default::default(),
            bias: Default::default(),
        }),
        multisample: wgpu::MultisampleState { count: SAMPLES, ..Default::default() },
        fragment: Some(wgpu::FragmentState {
            module: &module,
            entry_point: Some("paint"),
            compilation_options: Default::default(),
            targets: &[Some(wgpu::ColorTargetState {
                format: gpu.config.format,
                blend: Some(wgpu::BlendState { color: part(SrcAlpha, OneMinusSrcAlpha), alpha: part(One, OneMinusSrcAlpha) }),
                write_mask: wgpu::ColorWrites::ALL,
            })],
        }),
        multiview_mask: None,
        cache: None,
    })
}

impl Press {
    pub fn new(gpu: &Gpu) -> Self {
        let d = &gpu.device;
        let (letters, pictures) = (sheet(d, wgpu::TextureFormat::R8Unorm), sheet(d, wgpu::TextureFormat::Rgba8Unorm));
        let (pipe, screen) = (pipe(gpu), numbers(d, 16, wgpu::BufferUsages::UNIFORM));
        let sampler = d.create_sampler(&wgpu::SamplerDescriptor {
            mag_filter: wgpu::FilterMode::Linear,
            min_filter: wgpu::FilterMode::Linear,
            ..Default::default()
        });
        let (a, b) = (letters.create_view(&Default::default()), pictures.create_view(&Default::default()));
        let entry = |binding, resource| wgpu::BindGroupEntry { binding, resource };
        let group = d.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &pipe.get_bind_group_layout(0),
            entries: &[
                entry(0, screen.as_entire_binding()),
                entry(1, wgpu::BindingResource::TextureView(&a)),
                entry(2, wgpu::BindingResource::TextureView(&b)),
                entry(3, wgpu::BindingResource::Sampler(&sampler)),
            ],
        });
        Self { quads: numbers(d, 1 << 18, wgpu::BufferUsages::VERTEX), pipe, group, screen, letters, pictures }
    }
    /// Brings everything new to the card, before the picture is drawn.
    pub fn load(&mut self, gpu: &Gpu, ui: &mut Ui) {
        for n in ui.atlas.news.drain(..) {
            let (texture, bytes) = if n.letters { (&self.letters, 1) } else { (&self.pictures, 4) };
            gpu.queue.write_texture(
                wgpu::TexelCopyTextureInfo { texture, mip_level: 0, origin: wgpu::Origin3d { x: n.at.x, y: n.at.y, z: 0 }, aspect: Default::default() },
                &n.data,
                wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(n.at.w * bytes), rows_per_image: None },
                wgpu::Extent3d { width: n.at.w, height: n.at.h, depth_or_array_layers: 1 },
            );
        }
        let data: &[u8] = bytemuck::cast_slice(&ui.quads);
        if self.quads.size() < data.len() as u64 {
            self.quads = numbers(&gpu.device, (data.len() as u64).next_power_of_two(), wgpu::BufferUsages::VERTEX);
        }
        gpu.queue.write_buffer(&self.quads, 0, data);
        gpu.queue.write_buffer(&self.screen, 0, bytemuck::bytes_of(&[ui.size.0, ui.size.1, ui.scale, SHEET as f32]));
    }
    pub fn draw(&self, pass: &mut wgpu::RenderPass, ui: &Ui, part: usize) {
        let Some(&from) = ui.parts.get(part) else { return };
        let to = ui.parts.get(part + 1).copied().unwrap_or(ui.quads.len() as u32);
        if to > from {
            pass.set_pipeline(&self.pipe);
            pass.set_bind_group(0, &self.group, &[]);
            pass.set_vertex_buffer(0, self.quads.slice(..));
            pass.draw(0..6, from..to);
        }
    }
}
