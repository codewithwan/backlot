//! One way of drawing: two shaders, the shape of the numbers they read, and how the result lands on the picture.
use super::{DEPTH, Gpu, SAMPLES};
use wgpu::naga::ShaderStage;

/// One row of numbers for every corner, or for every copy.
pub struct Lane {
    pub stride: u64,
    pub per_copy: bool,
    /// Place in the shader, where it starts, how many numbers.
    pub parts: Vec<(u32, u64, u32)>,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Blend {
    None,
    Over,
    Add,
}
pub struct Look<'a> {
    pub vertex: &'a str,
    pub fragment: &'a str,
    pub lanes: Vec<Lane>,
    pub blend: Blend,
    pub depth_test: bool,
    pub depth_write: bool,
    /// 0 = both sides, 1 = the front only, 2 = the back only.
    pub side: u32,
    /// Turned inside out by a mirrored size.
    pub flipped: bool,
    /// For a sheet whose colours are numbers: no smooth edges.
    pub exact: bool,
    /// Reads more than one picture.
    pub more: bool,
    /// 0 = triangles, 1 = a line between every two points, 2 = one line through all of them.
    pub form: u32,
}

fn format(n: u32) -> wgpu::VertexFormat {
    match n {
        1 => wgpu::VertexFormat::Float32,
        2 => wgpu::VertexFormat::Float32x2,
        3 => wgpu::VertexFormat::Float32x3,
        _ => wgpu::VertexFormat::Float32x4,
    }
}
fn blend(b: Blend) -> Option<wgpu::BlendState> {
    use wgpu::BlendFactor::{One, OneMinusSrcAlpha, SrcAlpha};
    let part = |src_factor, dst_factor| wgpu::BlendComponent { src_factor, dst_factor, operation: wgpu::BlendOperation::Add };
    match b {
        Blend::None => None,
        Blend::Over => Some(wgpu::BlendState { color: part(SrcAlpha, OneMinusSrcAlpha), alpha: part(One, OneMinusSrcAlpha) }),
        Blend::Add => Some(wgpu::BlendState { color: part(SrcAlpha, One), alpha: part(One, One) }),
    }
}

impl Gpu {
    fn shader(&self, text: &str, stage: ShaderStage) -> wgpu::ShaderModule {
        self.device.create_shader_module(wgpu::ShaderModuleDescriptor {
            label: None,
            source: wgpu::ShaderSource::Glsl { shader: text.into(), stage, defines: &[] },
        })
    }
    /// Says what is wrong with a shader instead of falling over.
    pub fn pipeline(&mut self, id: u32, l: &Look) -> Result<(), String> {
        let scope = self.device.push_error_scope(wgpu::ErrorFilter::Validation);
        let made = self.build(l);
        if let Some(e) = pollster::block_on(scope.pop()) {
            return Err(e.to_string());
        }
        self.pipelines.insert(id, made);
        Ok(())
    }
    fn build(&self, l: &Look) -> wgpu::RenderPipeline {
        let (v, f) = (self.shader(l.vertex, ShaderStage::Vertex), self.shader(l.fragment, ShaderStage::Fragment));
        let parts: Vec<Vec<wgpu::VertexAttribute>> = l
            .lanes
            .iter()
            .map(|q| {
                q.parts
                    .iter()
                    .map(|&(shader_location, offset, n)| wgpu::VertexAttribute { format: format(n), offset, shader_location })
                    .collect()
            })
            .collect();
        let lanes: Vec<_> = l
            .lanes
            .iter()
            .zip(&parts)
            .map(|(q, attributes)| {
                Some(wgpu::VertexBufferLayout {
                    array_stride: q.stride,
                    step_mode: if q.per_copy { wgpu::VertexStepMode::Instance } else { wgpu::VertexStepMode::Vertex },
                    attributes,
                })
            })
            .collect();
        let layout = self.device.create_pipeline_layout(&wgpu::PipelineLayoutDescriptor {
            label: None,
            bind_group_layouts: &[Some(&self.layout), Some(&self.extra)][..1 + l.more as usize],
            immediate_size: 0,
        });
        self.device.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
            label: None,
            layout: Some(&layout),
            vertex: wgpu::VertexState { module: &v, entry_point: None, compilation_options: Default::default(), buffers: &lanes },
            primitive: wgpu::PrimitiveState {
                front_face: if l.flipped { wgpu::FrontFace::Cw } else { wgpu::FrontFace::Ccw },
                topology: [wgpu::PrimitiveTopology::TriangleList, wgpu::PrimitiveTopology::LineList, wgpu::PrimitiveTopology::LineStrip][l.form.min(2) as usize],
                strip_index_format: (l.form == 2).then_some(wgpu::IndexFormat::Uint32),
                cull_mode: [None, Some(wgpu::Face::Back), Some(wgpu::Face::Front)][l.side.min(2) as usize],
                ..Default::default()
            },
            depth_stencil: Some(wgpu::DepthStencilState {
                format: DEPTH,
                depth_write_enabled: Some(l.depth_write),
                depth_compare: Some(if l.depth_test { wgpu::CompareFunction::LessEqual } else { wgpu::CompareFunction::Always }),
                stencil: Default::default(),
                bias: Default::default(),
            }),
            multisample: wgpu::MultisampleState { count: if l.exact { 1 } else { SAMPLES }, ..Default::default() },
            fragment: Some(wgpu::FragmentState {
                module: &f,
                entry_point: None,
                compilation_options: Default::default(),
                targets: &[Some(wgpu::ColorTargetState {
                    format: self.config.format,
                    blend: blend(l.blend),
                    write_mask: wgpu::ColorWrites::ALL,
                })],
            }),
            multiview_mask: None,
            cache: None,
        })
    }
}
