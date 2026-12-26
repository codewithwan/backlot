//! What the pictures end up on: the window, its size, and who may draw in it.
use super::{DEPTH, Gpu, Layers, SAMPLES};

impl Gpu {
    /// Colours are ready for the screen when they leave the shader, so the picture must not change them again.
    pub(super) fn configure(s: Option<&wgpu::Surface>, a: &wgpu::Adapter, w: u32, h: u32) -> Result<wgpu::SurfaceConfiguration, String> {
        let Some(s) = s else {
            return Ok(wgpu::SurfaceConfiguration {
                usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC,
                format: wgpu::TextureFormat::Rgba8Unorm,
                color_space: Default::default(),
                width: w,
                height: h,
                present_mode: wgpu::PresentMode::Fifo,
                desired_maximum_frame_latency: 2,
                alpha_mode: wgpu::CompositeAlphaMode::Auto,
                view_formats: vec![],
            });
        };
        let mut c = s.get_default_config(a, w, h).ok_or("this screen cannot show pictures of this card")?;
        let caps = s.get_capabilities(a);
        c.format = caps.formats.iter().copied().find(|f| !f.is_srgb()).unwrap_or(c.format);
        c.present_mode = wgpu::PresentMode::Fifo;
        Ok(c)
    }
    pub fn resize(&mut self, w: u32, h: u32) {
        (self.config.width, self.config.height) = (w.max(1), h.max(1));
        if let Some(s) = &self.surface {
            s.configure(&self.device, &self.config);
        }
        self.layers = Some(self.layers_of(self.config.width, self.config.height));
    }
    pub fn layers_of(&self, width: u32, height: u32) -> Layers {
        let layer = |format| {
            let size = wgpu::Extent3d { width, height, depth_or_array_layers: 1 };
            self.device
                .create_texture(&wgpu::TextureDescriptor {
                    label: None,
                    size,
                    mip_level_count: 1,
                    sample_count: SAMPLES,
                    dimension: wgpu::TextureDimension::D2,
                    format,
                    usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::TRANSIENT_ATTACHMENT,
                    view_formats: &[],
                })
                .create_view(&Default::default())
        };
        Layers { color: layer(self.config.format), depth: layer(DEPTH) }
    }
    /// Something to draw on, and to read from afterwards.
    pub fn picture(&self, w: u32, h: u32, format: wgpu::TextureFormat) -> wgpu::TextureView {
        self.device
            .create_texture(&wgpu::TextureDescriptor {
                label: None,
                size: wgpu::Extent3d { width: w.max(1), height: h.max(1), depth_or_array_layers: 1 },
                mip_level_count: 1,
                sample_count: 1,
                dimension: wgpu::TextureDimension::D2,
                format,
                usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::TEXTURE_BINDING,
                view_formats: &[],
            })
            .create_view(&Default::default())
    }
    /// As if nothing had been put on the card yet: a new script begins.
    pub fn fresh(&mut self) {
        self.pipelines.clear();
        self.buffers.clear();
        self.textures.retain(|id, _| *id == 0);
        self.sheets.clear();
        self.more.borrow_mut().clear();
    }
    /// Somebody else draws in the window for a while.
    pub fn lend(&mut self) -> Option<wgpu::Surface<'static>> {
        self.dark = self.surface.is_some();
        self.surface.take()
    }
    pub fn back(&mut self, s: wgpu::Surface<'static>) {
        (self.surface, self.dark) = (Some(s), false);
        self.resize(self.config.width, self.config.height);
    }
    /// Pictures wait for the screen, or come as fast as they can where the system allows that.
    pub fn sync(&mut self, on: bool) {
        self.config.present_mode = if on { wgpu::PresentMode::Fifo } else { wgpu::PresentMode::AutoNoVsync };
        self.resize(self.config.width, self.config.height);
    }
    /// Milliseconds the card needed for a picture, 0 = it does not say.
    pub fn card(&self) -> f64 {
        self.clock.ms as f64
    }
    pub fn surface(&self) -> Option<&wgpu::Surface<'static>> {
        self.surface.as_ref()
    }
}
