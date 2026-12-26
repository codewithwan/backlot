//! Draws one picture from a list of orders. The script writes the list, so nothing goes back and forth while drawing.
use super::{Gpu, Layers, glow::Glow, sheet::Kind};
use crate::ui::{Ui, quads::Press};

/// An order starts with what it is.
const VIEW: u32 = 0;
const DRAW: u32 = 1;
const MENU: u32 = 2;
/// At the beginning, after the sheets: everything up to CUT gets the soft light of a film.
const GLOW: u32 = 3;
const CUT: u32 = 4;
/// Before everything else: everything up to CUT is drawn on a sheet of its own, for the materials that read it.
const SHEET: u32 = 5;
/// What the next thing reads besides its first picture.
const MORE: u32 = 6;

/// The menus and what prints them.
pub type Menu<'a> = (&'a Press, &'a Ui);

/// What is drawn on.
struct Paper<'a> {
    to: &'a wgpu::TextureView,
    size: (u32, u32),
    kind: Option<&'a Kind>,
    layers: Option<&'a Layers>,
    /// The finished world lies below everything.
    under: Option<&'a Glow>,
    /// Nothing is drawn after it.
    last: bool,
}
struct Orders<'a>(std::slice::Iter<'a, u32>);
impl Orders<'_> {
    fn next(&mut self) -> u32 {
        self.0.next().copied().unwrap_or(0)
    }
}

impl Gpu {
    /// Nothing to show this time. What was sent still has to go, or it piles up in memory until the next picture.
    fn pass(&self) {
        self.queue.submit([]);
        let _ = self.device.poll(wgpu::PollType::Poll);
    }
    /// `orders` as u32: VIEW x y w h camera layer | MENU part | DRAW pipeline texture material thing lanes(n, ids) index(0 = none) first count copies
    /// | MORE n ids | SHEET id w h smooth r g b (of 1000) ... CUT | GLOW light corners size (each of 1000) ... CUT.
    pub fn draw(&mut self, orders: &[u32], values: &[u8], back: [f64; 3], menu: Menu) {
        self.room(values.len() as u64);
        if !values.is_empty() {
            self.queue.write_buffer(&self.values, 0, values);
        }
        if self.dark {
            let to = self.picture(self.config.width, self.config.height, self.config.format);
            self.paint(orders, back, menu, &to);
        }
        if self.surface().is_none() {
            return self.pass();
        }
        let start = std::time::Instant::now();
        use wgpu::CurrentSurfaceTexture::{Lost, Outdated, Suboptimal, Success};
        let shown = match self.surface().unwrap().get_current_texture() {
            Success(t) | Suboptimal(t) => t,
            Outdated | Lost => return self.resize(self.config.width, self.config.height),
            _ => {
                self.unseen = true;
                return self.pass();
            }
        };
        self.unseen = false;
        self.wait = start.elapsed().as_secs_f64() * 1000.0;
        let view = shown.texture.create_view(&Default::default());
        self.paint(orders, back, menu, &view);
        if let Some(mut v) = self.veil.take()
            && v.lift(&view, (self.config.width, self.config.height))
        {
            self.veil = Some(v);
        }
        self.queue.present(shown);
    }
    pub fn paint(&mut self, orders: &[u32], back: [f64; 3], menu: Menu, to: &wgpu::TextureView) {
        let mut enc = self.device.create_command_encoder(&Default::default());
        let mut o = Orders(orders.iter());
        self.triangles = 0;
        self.clock.begin();
        while o.0.as_slice().first() == Some(&SHEET) {
            let (_, id, w, h, smooth) = (o.next(), o.next(), o.next(), o.next(), o.next() == 1);
            let own = [0; 3].map(|_| o.next() as f64 / 1000.0);
            self.sheet(id, w, h, smooth);
            let s = &self.sheets[&id];
            let on = Paper { to: &s.view, size: s.size, kind: Some(&s.on), layers: None, under: None, last: false };
            self.triangles += self.part(&mut enc, &mut o, own, menu, on);
        }
        if o.0.as_slice().first() == Some(&GLOW) {
            let (_, light, edge, scale) = (o.next(), o.next(), o.next(), o.next().clamp(250, 2000));
            let mut glow = self.glow.take().unwrap_or_else(|| Glow::new(self));
            glow.ready(self, light as f32 / 1000.0, edge as f32 / 1000.0, scale as f32 / 1000.0);
            let (scene, size, layers) = glow.scene();
            self.triangles += self.part(&mut enc, &mut o, back, menu, Paper { to: scene, size, kind: None, layers, under: None, last: false });
            glow.blur(&mut enc);
            self.triangles += self.part(&mut enc, &mut o, back, menu, self.window(to, Some(&glow)));
            self.glow = Some(glow);
        } else {
            self.triangles += self.part(&mut enc, &mut o, back, menu, self.window(to, None));
        }
        self.clock.copy(&mut enc);
        self.queue.submit([enc.finish()]);
        self.clock.ask();
    }
    fn window<'a>(&self, to: &'a wgpu::TextureView, under: Option<&'a Glow>) -> Paper<'a> {
        Paper { to, size: (self.config.width, self.config.height), kind: None, layers: None, under, last: true }
    }
    /// Follows the orders up to the next CUT, and says how many triangles that were.
    fn part(&self, enc: &mut wgpu::CommandEncoder, o: &mut Orders, back: [f64; 3], menu: Menu, on: Paper) -> u64 {
        let own = match on.kind {
            Some(Kind::Smooth(l)) => Some(l),
            _ => on.layers.or(self.layers.as_ref()),
        };
        let layers = own.expect("resized before drawing");
        // without smooth edges it is drawn straight onto the sheet
        let (view, resolve_target, depth) = match on.kind {
            Some(Kind::Exact(depth)) => (on.to, None, depth),
            _ => (&layers.color, Some(on.to), &layers.depth),
        };
        let (wide, high) = on.size;
        // places are given for the window; the world may be drawn finer or coarser than that
        let (sx, sy) = if on.kind.is_some() { (1.0, 1.0) } else { (wide as f32 / self.config.width as f32, high as f32 / self.config.height as f32) };
        let mut triangles = 0;
        let mut pass = enc.begin_render_pass(&wgpu::RenderPassDescriptor {
            label: None,
            color_attachments: &[Some(wgpu::RenderPassColorAttachment {
                view,
                depth_slice: None,
                resolve_target,
                ops: wgpu::Operations {
                    load: wgpu::LoadOp::Clear(wgpu::Color { r: back[0], g: back[1], b: back[2], a: 1.0 }),
                    store: if resolve_target.is_some() { wgpu::StoreOp::Discard } else { wgpu::StoreOp::Store },
                },
            })],
            depth_stencil_attachment: Some(wgpu::RenderPassDepthStencilAttachment {
                view: depth,
                depth_ops: Some(wgpu::Operations { load: wgpu::LoadOp::Clear(1.0), store: wgpu::StoreOp::Discard }),
                stencil_ops: None,
            }),
            timestamp_writes: if on.kind.is_some() { None } else { self.clock.writes(on.under.is_none(), on.last) },
            ..Default::default()
        });
        if let Some(g) = on.under {
            g.finish(&mut pass);
        }
        let (mut camera, mut last) = (0, 0);
        while let Some(&kind) = o.0.next() {
            if kind == CUT {
                break;
            } else if kind == VIEW {
                let at = |n: u32, by: f32| (n as f32 * by).round() as u32;
                let q = [at(o.next(), sx), at(o.next(), sy), at(o.next(), sx), at(o.next(), sy)];
                let place = o.next();
                // a small world in a menu lies in front of everything that was drawn before
                let (near, far) = match (o.next(), on.kind) {
                    (_, Some(_)) => (0.0, 1.0),
                    (0, _) => (0.1, 1.0),
                    _ => (0.0, 0.1),
                };
                let (w, h) = (q[2].min(wide - q[0].min(wide)), q[3].min(high - q[1].min(high)));
                pass.set_viewport(q[0] as f32, q[1] as f32, w.max(1) as f32, h.max(1) as f32, near, far);
                pass.set_scissor_rect(q[0], q[1], w, h);
                (camera, last) = (place, 0);
            } else if kind == MENU {
                pass.set_viewport(0.0, 0.0, wide as f32, high as f32, 0.0, 1.0);
                pass.set_scissor_rect(0, 0, wide, high);
                let part = o.next() as usize;
                if !self.bare {
                    menu.0.draw(&mut pass, menu.1, part);
                }
                last = 0;
            } else if kind == MORE {
                let ids = (0..o.next()).map(|_| o.next()).collect();
                pass.set_bind_group(1, &self.handful(ids), &[]);
            } else if kind == DRAW {
                let (pipe, tex, mat, thing) = (o.next(), o.next(), o.next(), o.next());
                let ready = self.pipelines.get(&pipe);
                if let Some(p) = ready
                    && last != pipe
                {
                    pass.set_pipeline(p);
                    last = pipe;
                }
                let group = &self.textures.get(&tex).unwrap_or(&self.textures[&0]).group;
                pass.set_bind_group(0, group, &[camera, mat, thing]);
                for i in 0..o.next() {
                    if let Some(b) = self.buffers.get(&o.next()) {
                        pass.set_vertex_buffer(i, b.slice(..));
                    }
                }
                let (index, first, count, copies) = (o.next(), o.next(), o.next(), o.next());
                if ready.is_none() {
                    continue;
                }
                triangles += count as u64 / 3 * copies as u64;
                if let Some(b) = self.buffers.get(&index).filter(|_| index != 0) {
                    pass.set_index_buffer(b.slice(..), wgpu::IndexFormat::Uint32);
                    pass.draw_indexed(first..first + count, 0, 0..copies);
                } else {
                    pass.draw(first..first + count, 0..copies);
                }
            }
        }
        triangles
    }
}
