//! The graphics card: one device, and everything the script has put on it.
pub mod clock;
pub mod frame;
pub mod glow;
pub mod pipeline;
pub mod sheet;
pub mod shot;
mod window;

use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;
use wgpu::util::DeviceExt;
use winit::window::Window;

/// Room of one block of values in a shader. Enough for a body with many bones.
pub const BLOCK: u64 = 16384;
/// Pictures a material may read besides its first one.
pub const OTHERS: u32 = 7;
pub const DEPTH: wgpu::TextureFormat = wgpu::TextureFormat::Depth32Float;
pub const SAMPLES: u32 = 4;

pub struct Texture {
    pub group: wgpu::BindGroup,
    view: wgpu::TextureView,
    sharp: bool,
}
pub struct Gpu {
    pub device: wgpu::Device,
    pub queue: wgpu::Queue,
    pub name: String,
    surface: Option<wgpu::Surface<'static>>,
    pub config: wgpu::SurfaceConfiguration,
    /// Smooth edges and depth, as large as the picture.
    pub layers: Option<Layers>,
    pub layout: wgpu::BindGroupLayout,
    pub extra: wgpu::BindGroupLayout,
    pub pipelines: HashMap<u32, wgpu::RenderPipeline>,
    pub buffers: HashMap<u32, wgpu::Buffer>,
    pub textures: HashMap<u32, Texture>,
    pub sheets: HashMap<u32, sheet::Sheet>,
    more: RefCell<HashMap<Vec<u32>, wgpu::BindGroup>>,
    /// All values of one picture, one block after the other.
    pub values: wgpu::Buffer,
    pub triangles: u64,
    glow: Option<glow::Glow>,
    /// The window is lent to somebody else: pictures are drawn all the same, so everything is on the card before anybody looks.
    dark: bool,
    /// For the length of one photo: the menus stay out of it.
    bare: bool,
    /// What still lies over the first pictures.
    pub veil: Option<crate::splash::Splash>,
    clock: clock::Clock,
    /// Milliseconds the last picture waited for the screen.
    pub wait: f64,
    /// The window took no picture the last time, as nobody can see it.
    pub unseen: bool,
}
pub struct Layers {
    pub color: wgpu::TextureView,
    pub depth: wgpu::TextureView,
}

/// The picture without a window is as large as asked for.
pub enum Target {
    Window(Arc<Window>),
    Picture(u32, u32),
}

impl Gpu {
    pub fn new(target: Target) -> Result<Self, String> {
        let mut wish = wgpu::InstanceDescriptor::new_without_display_handle();
        wish.backends = wgpu::Backends::METAL | wgpu::Backends::VULKAN | wgpu::Backends::DX12;
        let instance = wgpu::Instance::new(wish);
        let (surface, w, h) = match target {
            Target::Window(win) => {
                let s = win.inner_size();
                (Some(instance.create_surface(win).map_err(|e| e.to_string())?), s.width.max(1), s.height.max(1))
            }
            Target::Picture(w, h) => (None, w, h),
        };
        let adapter = pollster::block_on(instance.request_adapter(&wgpu::RequestAdapterOptions {
            power_preference: wgpu::PowerPreference::HighPerformance,
            compatible_surface: surface.as_ref(),
            ..Default::default()
        }))
        .map_err(|e| format!("no graphics card can be used: {e}"))?;
        let (device, queue) = pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor {
            required_features: adapter.features() & wgpu::Features::TIMESTAMP_QUERY,
            required_limits: wgpu::Limits { max_buffer_size: 512 << 20, max_vertex_buffers: 16, ..Default::default() }.using_resolution(adapter.limits()),
            ..Default::default()
        }))
        .map_err(|e| e.to_string())?;
        let config = Self::configure(surface.as_ref(), &adapter, w, h)?;
        let info = adapter.get_info();
        crate::tell::watch(&device);
        let mut g = Self {
            layout: Self::layout(&device),
            extra: Self::others(&device),
            values: Self::values(&device, 1 << 20),
            name: format!("{} ({:?})", info.name, info.backend),
            clock: clock::Clock::new(&device, &queue),
            device,
            queue,
            surface,
            config,
            layers: None,
            pipelines: HashMap::new(),
            buffers: HashMap::new(),
            textures: HashMap::new(),
            sheets: HashMap::new(),
            more: RefCell::default(),
            triangles: 0,
            glow: None,
            dark: false,
            bare: false,
            veil: None,
            wait: 0.0,
            unseen: false,
        };
        g.texture(0, 1, 1, &[&[255; 4]], false);
        g.resize(w, h);
        Ok(g)
    }
    fn values(device: &wgpu::Device, size: u64) -> wgpu::Buffer {
        device.create_buffer(&wgpu::BufferDescriptor {
            label: Some("values"),
            size,
            usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        })
    }
    /// The camera, the material, the thing itself, and one texture: every shader sees the same five places.
    fn layout(device: &wgpu::Device) -> wgpu::BindGroupLayout {
        let block = |binding| wgpu::BindGroupLayoutEntry {
            binding,
            visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
            ty: wgpu::BindingType::Buffer {
                ty: wgpu::BufferBindingType::Uniform,
                has_dynamic_offset: true,
                min_binding_size: None,
            },
            count: None,
        };
        let seen = |binding, ty| wgpu::BindGroupLayoutEntry {
            binding,
            visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
            ty,
            count: None,
        };
        device.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor {
            label: None,
            entries: &[
                block(0),
                block(1),
                block(2),
                seen(3, wgpu::BindingType::Texture {
                    sample_type: wgpu::TextureSampleType::Float { filterable: true },
                    view_dimension: wgpu::TextureViewDimension::D2,
                    multisampled: false,
                }),
                seen(4, wgpu::BindingType::Sampler(wgpu::SamplerBindingType::Filtering)),
            ],
        })
    }
    /// `sharp` = every point of the picture stays a square, however near it is.
    fn reader(&self, sharp: bool) -> wgpu::Sampler {
        self.device.create_sampler(&wgpu::SamplerDescriptor {
            address_mode_u: wgpu::AddressMode::Repeat,
            address_mode_v: wgpu::AddressMode::Repeat,
            mag_filter: if sharp { wgpu::FilterMode::Nearest } else { wgpu::FilterMode::Linear },
            min_filter: wgpu::FilterMode::Linear,
            mipmap_filter: wgpu::MipmapFilterMode::Linear,
            ..Default::default()
        })
    }
    fn group(&self, view: &wgpu::TextureView, sharp: bool) -> wgpu::BindGroup {
        let sampler = self.reader(sharp);
        let block = |binding| wgpu::BindGroupEntry {
            binding,
            resource: wgpu::BindingResource::Buffer(wgpu::BufferBinding {
                buffer: &self.values,
                offset: 0,
                size: wgpu::BufferSize::new(BLOCK),
            }),
        };
        self.device.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &self.layout,
            entries: &[
                block(0),
                block(1),
                block(2),
                wgpu::BindGroupEntry { binding: 3, resource: wgpu::BindingResource::TextureView(view) },
                wgpu::BindGroupEntry { binding: 4, resource: wgpu::BindingResource::Sampler(&sampler) },
            ],
        })
    }
    /// `levels` = the picture and its smaller copies, each half as large. Only the picture: the copies are made here.
    pub fn texture(&mut self, id: u32, w: u32, h: u32, levels: &[&[u8]], sharp: bool) {
        let made = (levels.len() == 1).then(|| sheet::smaller(w as usize, h as usize, levels[0]));
        let (many, all) = match &made {
            Some(m) => (m.len(), m.concat()),
            None => (levels.len(), levels.concat()),
        };
        let t = self.device.create_texture_with_data(
            &self.queue,
            &wgpu::TextureDescriptor {
                label: None,
                size: wgpu::Extent3d { width: w, height: h, depth_or_array_layers: 1 },
                mip_level_count: many as u32,
                sample_count: 1,
                dimension: wgpu::TextureDimension::D2,
                format: wgpu::TextureFormat::Rgba8Unorm,
                usage: wgpu::TextureUsages::TEXTURE_BINDING,
                view_formats: &[],
            },
            wgpu::util::TextureDataOrder::MipMajor,
            &all,
        );
        let view = t.create_view(&Default::default());
        let group = self.group(&view, sharp);
        self.textures.insert(id, Texture { group, view, sharp });
        self.more.borrow_mut().clear();
    }
    /// Puts numbers on the card. The same buffer is used again while they fit.
    pub fn buffer(&mut self, id: u32, data: &[u8]) {
        if let Some(b) = self.buffers.get(&id)
            && b.size() >= data.len() as u64
        {
            self.queue.write_buffer(b, 0, data);
            return;
        }
        let b = self.device.create_buffer_init(&wgpu::util::BufferInitDescriptor {
            label: None,
            contents: data,
            usage: wgpu::BufferUsages::VERTEX | wgpu::BufferUsages::INDEX | wgpu::BufferUsages::COPY_DST,
        });
        self.buffers.insert(id, b);
    }
    /// Room for this many bytes of values.
    pub fn room(&mut self, bytes: u64) {
        let need = bytes + BLOCK;
        if self.values.size() >= need {
            return;
        }
        self.values = Self::values(&self.device, need.next_power_of_two());
        let made: Vec<(u32, wgpu::BindGroup)> = self.textures.iter().map(|(id, t)| (*id, self.group(&t.view, t.sharp))).collect();
        for (id, group) in made {
            self.textures.get_mut(&id).unwrap().group = group;
        }
    }
}
