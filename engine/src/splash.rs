//! The picture while the game is made ready. It is drawn on a thread of its own, so it moves on while the script is busy; at the end it
//! lifts off the first picture of the game. What it looks like belongs to the game: `assets/splash`
//! with `logo.svg`, and if it wants to paint for itself a `splash.wgsl` and a second drawing. Without a logo there is none.
use crate::files::Files;
use crate::gpu::Gpu;
use resvg::{tiny_skia, usvg};
use std::{
    sync::{
        Arc,
        atomic::{AtomicBool, AtomicU32, Ordering::Relaxed},
    },
    thread::JoinHandle,
    time::{Duration, Instant},
};

const FOLDER: &str = "assets/splash";
/// For games that bring no shader of their own: the logo fills up.
const PLAIN: &str = include_str!("splash.wgsl");
/// Never shorter than this, or nobody has seen it, unless somebody is in a hurry.
const LEAST: f32 = 1.9;
/// Seconds it takes to lift.
const LIFT: f32 = 0.8;

#[repr(C)]
#[derive(Clone, Copy, bytemuck::Pod, bytemuck::Zeroable)]
struct Look {
    size: [f32; 2],
    time: f32,
    done: f32,
    leave: f32,
    logo: f32,
    mark: f32,
    free: f32,
    /// The colour of the game behind everything.
    back: [f32; 4],
}
/// What both threads know.
#[derive(Default)]
struct Shared {
    /// How much is ready, 0 to 1, as bits.
    done: AtomicU32,
    hurry: AtomicBool,
    stop: AtomicBool,
    /// The water stands at the top.
    full: AtomicBool,
    size: [AtomicU32; 2],
}
struct Brush {
    device: wgpu::Device,
    queue: wgpu::Queue,
    pipe: wgpu::RenderPipeline,
    group: wgpu::BindGroup,
    look: wgpu::Buffer,
    logo: f32,
    mark: f32,
}
type Lent = (wgpu::Surface<'static>, Brush);
pub struct Splash {
    shared: Arc<Shared>,
    start: Instant,
    drawing: Option<JoinHandle<Lent>>,
    brush: Option<Brush>,
    left: f32,
    last: Option<Instant>,
}

/// A drawing as points, this wide.
fn points(svg: &[u8], wide: f32) -> Option<tiny_skia::Pixmap> {
    let tree = usvg::Tree::from_str(std::str::from_utf8(svg).ok()?, &Default::default(), &Default::default()).ok()?;
    let k = wide / tree.size().width();
    let mut map = tiny_skia::Pixmap::new(wide as u32, (tree.size().height() * k).ceil() as u32)?;
    resvg::render(&tree, tiny_skia::Transform::from_scale(k, k), &mut map.as_mut());
    Some(map)
}
impl Brush {
    fn new(g: &Gpu, files: &Files) -> Option<Self> {
        let code = files.asset(&format!("{FOLDER}/splash.wgsl")).and_then(|b| String::from_utf8(b).ok()).unwrap_or_else(|| PLAIN.into());
        let wide = (g.config.width as f32 * 0.55).clamp(400.0, 1800.0);
        let logo = points(&files.asset(&format!("{FOLDER}/logo.svg"))?, wide)?;
        // the shader may use one more drawing; whoever has none gets an empty point
        let mark = files.asset(&crate::about::about().mark).and_then(|b| points(&b, wide * 0.4)).or_else(|| tiny_skia::Pixmap::new(1, 1))?;
        let d = &g.device;
        let view = |m: &tiny_skia::Pixmap| {
            use wgpu::util::DeviceExt;
            let size = wgpu::Extent3d { width: m.width(), height: m.height(), depth_or_array_layers: 1 };
            d.create_texture_with_data(
                &g.queue,
                &wgpu::TextureDescriptor {
                    label: None,
                    size,
                    mip_level_count: 1,
                    sample_count: 1,
                    dimension: wgpu::TextureDimension::D2,
                    format: wgpu::TextureFormat::Rgba8Unorm,
                    usage: wgpu::TextureUsages::TEXTURE_BINDING,
                    view_formats: &[],
                },
                Default::default(),
                m.data(),
            )
            .create_view(&Default::default())
        };
        let module = d.create_shader_module(wgpu::ShaderModuleDescriptor { label: None, source: wgpu::ShaderSource::Wgsl(code.into()) });
        let pipe = d.create_render_pipeline(&wgpu::RenderPipelineDescriptor {
            label: None,
            layout: None,
            vertex: wgpu::VertexState { module: &module, entry_point: Some("whole"), compilation_options: Default::default(), buffers: &[] },
            primitive: Default::default(),
            depth_stencil: None,
            multisample: Default::default(),
            fragment: Some(wgpu::FragmentState {
                module: &module,
                entry_point: Some("paint"),
                compilation_options: Default::default(),
                targets: &[Some(wgpu::ColorTargetState {
                    format: g.config.format,
                    blend: Some(wgpu::BlendState::PREMULTIPLIED_ALPHA_BLENDING),
                    write_mask: wgpu::ColorWrites::ALL,
                })],
            }),
            multiview_mask: None,
            cache: None,
        });
        let look = d.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: size_of::<Look>() as u64,
            usage: wgpu::BufferUsages::UNIFORM | wgpu::BufferUsages::COPY_DST,
            mapped_at_creation: false,
        });
        let how = d.create_sampler(&wgpu::SamplerDescriptor {
            mag_filter: wgpu::FilterMode::Linear,
            min_filter: wgpu::FilterMode::Linear,
            ..Default::default()
        });
        let entry = |binding, resource| wgpu::BindGroupEntry { binding, resource };
        let group = d.create_bind_group(&wgpu::BindGroupDescriptor {
            label: None,
            layout: &pipe.get_bind_group_layout(0),
            entries: &[
                entry(0, look.as_entire_binding()),
                entry(1, wgpu::BindingResource::Sampler(&how)),
                entry(2, wgpu::BindingResource::TextureView(&view(&logo))),
                entry(3, wgpu::BindingResource::TextureView(&view(&mark))),
            ],
        });
        let shape = |m: &tiny_skia::Pixmap| m.width() as f32 / m.height() as f32;
        Some(Self { device: d.clone(), queue: g.queue.clone(), pipe, group, look, logo: shape(&logo), mark: shape(&mark) })
    }
    /// Over whatever is there already, unless it is the first.
    fn paint(&self, to: &wgpu::TextureView, size: (u32, u32), time: f32, done: f32, leave: f32) {
        let b = crate::about::about().back;
        let look = Look { size: [size.0 as f32, size.1 as f32], time, done, leave, logo: self.logo, mark: self.mark, free: 0.0, back: [b[0] as f32, b[1] as f32, b[2] as f32, 1.0] };
        self.queue.write_buffer(&self.look, 0, bytemuck::bytes_of(&look));
        let mut enc = self.device.create_command_encoder(&Default::default());
        {
            let load = if leave > 0.0 { wgpu::LoadOp::Load } else { wgpu::LoadOp::Clear(wgpu::Color::BLACK) };
            let mut pass = enc.begin_render_pass(&wgpu::RenderPassDescriptor {
                color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                    view: to,
                    depth_slice: None,
                    resolve_target: None,
                    ops: wgpu::Operations { load, store: wgpu::StoreOp::Store },
                })],
                ..Default::default()
            });
            pass.set_pipeline(&self.pipe);
            pass.set_bind_group(0, &self.group, &[]);
            pass.draw(0..3, 0..1);
        }
        self.queue.submit([enc.finish()]);
    }
}
/// The thread: draws until it is told to stop, then gives the window back.
fn draw(surface: wgpu::Surface<'static>, mut config: wgpu::SurfaceConfiguration, brush: Brush, s: &Shared, start: Instant) -> Lent {
    let mut shown = 0f32;
    let mut last = Instant::now();
    while !s.stop.load(Relaxed) {
        let (w, h) = (s.size[0].load(Relaxed), s.size[1].load(Relaxed));
        if (w, h) != (config.width, config.height) {
            (config.width, config.height) = (w, h);
            surface.configure(&brush.device, &config);
        }
        let secs = last.elapsed().as_secs_f32().min(0.1);
        last = Instant::now();
        let hurry = s.hurry.load(Relaxed);
        // the water never jumps: it follows what is ready, and never outruns its own time
        let most = if hurry { 1.0 } else { start.elapsed().as_secs_f32() / (LEAST - 0.3) };
        let want = f32::from_bits(s.done.load(Relaxed)).min(most);
        shown += (want - shown).clamp(0.0, secs * if hurry { 6.0 } else { 1.6 });
        if shown > 0.999 {
            s.full.store(true, Relaxed);
        }
        use wgpu::CurrentSurfaceTexture::{Suboptimal, Success};
        match surface.get_current_texture() {
            Success(t) | Suboptimal(t) => {
                let ease = shown * shown * (3.0 - 2.0 * shown);
                brush.paint(&t.texture.create_view(&Default::default()), (w, h), start.elapsed().as_secs_f32(), ease, 0.0);
                brush.queue.present(t);
            }
            _ => {
                surface.configure(&brush.device, &config);
                std::thread::sleep(Duration::from_millis(16));
            }
        }
    }
    (surface, brush)
}
impl Splash {
    /// Takes the window away from the graphics until `finish`.
    pub fn start(g: &mut Gpu, files: &Files) -> Self {
        let mut me = Self { shared: Arc::default(), start: Instant::now(), drawing: None, brush: None, left: 0.0, last: None };
        me.resize(g.config.width, g.config.height);
        if let Some(brush) = Brush::new(g, files)
            && let Some(surface) = g.lend()
        {
            let (config, shared, start) = (g.config.clone(), me.shared.clone(), me.start);
            me.drawing = Some(std::thread::spawn(move || draw(surface, config, brush, &shared, start)));
        }
        me
    }
    /// How it looks `time` seconds after the start, with this much ready and this much of it gone, as a file.
    pub fn shot(g: &mut Gpu, files: &Files, [time, done, leave]: [f32; 3], to: &std::path::Path) -> Result<(), String> {
        let brush = Brush::new(g, files).ok_or("there is no splash")?;
        let size = (g.config.width, g.config.height);
        g.file(to, |_, view| brush.paint(view, size, time, done, leave)).map(drop)
    }
    pub fn resize(&self, w: u32, h: u32) {
        self.shared.size[0].store(w.max(1), Relaxed);
        self.shared.size[1].store(h.max(1), Relaxed);
    }
    pub fn done(&self, k: f32) {
        self.shared.done.store(k.clamp(0.0, 1.0).to_bits(), Relaxed);
    }
    /// Somebody pressed something: as short as the game allows.
    pub fn hurry(&self) {
        self.shared.hurry.store(true, Relaxed);
    }
    pub fn full(&self) -> bool {
        self.drawing.as_ref().is_none_or(|t| t.is_finished()) || self.shared.full.load(Relaxed)
    }
    /// Gives the window back.
    pub fn finish(&mut self, g: &mut Gpu) -> Result<(), String> {
        self.shared.stop.store(true, Relaxed);
        if let Some(t) = self.drawing.take() {
            let (surface, brush) = t.join().map_err(|_| "the first picture could not be drawn")?;
            g.back(surface);
            self.brush = Some(brush);
        }
        Ok(())
    }
    /// The next bit of lifting off, over a finished picture. False when nothing is left of it.
    pub fn lift(&mut self, to: &wgpu::TextureView, size: (u32, u32)) -> bool {
        let secs = self.last.replace(Instant::now()).map_or(0.0, |t| t.elapsed().as_secs_f32());
        self.left += secs.min(0.05) / LIFT;
        let (Some(b), true) = (&self.brush, self.left < 1.0) else {
            return false;
        };
        let k = self.left;
        b.paint(to, size, self.start.elapsed().as_secs_f32(), 1.0, (k * k * (3.0 - 2.0 * k)).max(0.001));
        true
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn the_shader_can_be_read() {
        let code = super::PLAIN;
        let module = wgpu::naga::front::wgsl::parse_str(code).unwrap();
        wgpu::naga::valid::Validator::new(Default::default(), Default::default()).validate(&module).unwrap();
    }
}
