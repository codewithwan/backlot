//! A picture as a file, also without any window: this is how the engine is tested.
use super::{Gpu, frame::Menu};
use std::{
    fs::File,
    io::BufWriter,
    path::{Path, PathBuf},
    sync::atomic::{AtomicUsize, Ordering},
};

/// Photos that are on their way to the disk.
static UNDERWAY: AtomicUsize = AtomicUsize::new(0);

/// What was drawn, on its way back from the card.
struct Drawn {
    out: wgpu::Buffer,
    size: (u32, u32),
    row: u32,
    /// Red and blue the other way round, as in a window.
    turned: bool,
}
impl Drawn {
    /// The points of it, once the buffer can be read. Nothing of a picture is see-through.
    fn points(&self) -> Result<Vec<u8>, String> {
        let data = self.out.slice(..).get_mapped_range().map_err(|e| e.to_string())?;
        let mut all: Vec<u8> = data.chunks(self.row as usize).flat_map(|r| &r[..(self.size.0 * 4) as usize]).copied().collect();
        for p in all.chunks_exact_mut(4) {
            if self.turned {
                p.swap(0, 2);
            }
            p[3] = 255;
        }
        Ok(all)
    }
}
fn write(to: &Path, points: &[u8], (w, h): (u32, u32)) -> Result<(), String> {
    let mut e = png::Encoder::new(BufWriter::new(File::create(to).map_err(|e| e.to_string())?), w, h);
    e.set_color(png::ColorType::Rgba);
    e.write_header().and_then(|mut q| q.write_image_data(points)).map_err(|e| e.to_string())
}
/// Only the middle of it: `part` of its width and of its height.
fn middle(points: Vec<u8>, (w, h): (u32, u32), part: f64) -> (Vec<u8>, (u32, u32)) {
    if !(0.05..1.0).contains(&part) {
        return (points, (w, h));
    }
    let (nw, nh) = (((w as f64 * part) as u32).max(1), ((h as f64 * part) as u32).max(1));
    let (x, y) = ((w - nw) / 2, (h - nh) / 2);
    let row = |r: u32| ((r * w + x) * 4) as usize..((r * w + x + nw) * 4) as usize;
    ((y..y + nh).flat_map(|r| &points[row(r)]).copied().collect(), (nw, nh))
}
/// No wider than `most`: every point is the mean of those it stands for.
fn smaller(points: Vec<u8>, (w, h): (u32, u32), most: u32) -> (Vec<u8>, (u32, u32)) {
    if most == 0 || w <= most {
        return (points, (w, h));
    }
    let (nw, nh) = (most, (h as u64 * most as u64 / w as u64).max(1) as u32);
    let mut to = Vec::with_capacity((nw * nh * 4) as usize);
    let span = |i: u32, n: u32, of: u32| (i as u64 * of as u64 / n as u64) as u32..(((i + 1) as u64 * of as u64).div_ceil(n as u64)) as u32;
    for y in 0..nh {
        for x in 0..nw {
            let (mut sum, mut n) = ([0u32; 3], 0);
            for sy in span(y, nh, h) {
                for sx in span(x, nw, w) {
                    let at = ((sy * w + sx) * 4) as usize;
                    for c in 0..3 {
                        sum[c] += points[at + c] as u32;
                    }
                    n += 1;
                }
            }
            to.extend([(sum[0] / n) as u8, (sum[1] / n) as u8, (sum[2] / n) as u8, 255]);
        }
    }
    (to, (nw, nh))
}

impl Gpu {
    pub fn shot(&mut self, orders: &[u32], back: [f64; 3], menu: Menu, to: &Path) -> Result<String, String> {
        self.file(to, |g, view| g.paint(orders, back, menu, view))
    }
    /// A photo while the game goes on: nobody waits for the card or the disk. `most` = how wide it may be, 0 = as it is; `bare` = without the menus,
    /// `part` = how much of the middle is kept.
    pub fn photo(&mut self, orders: &[u32], back: [f64; 3], menu: Menu, to: PathBuf, (most, bare, part): (u32, bool, f64)) {
        self.bare = bare;
        let d = self.draws(|g, view| g.paint(orders, back, menu, view));
        self.bare = false;
        UNDERWAY.fetch_add(1, Ordering::SeqCst);
        let out = d.out.clone();
        // it is told with one of the next pictures, and all the work is done beside the game
        out.slice(..).map_async(wgpu::MapMode::Read, move |r| {
            std::thread::spawn(move || {
                let done = r.map_err(|e| e.to_string()).and_then(|()| d.points()).and_then(|p| {
                    let (p, size) = middle(p, d.size, part);
                    let (p, size) = smaller(p, size, most);
                    // half a photo is never found under its name
                    let new = to.with_extension("new");
                    write(&new, &p, size)?;
                    std::fs::rename(&new, &to).map_err(|e| e.to_string())
                });
                match done {
                    Ok(()) => crate::tell::say(&format!("photo: {}", to.display())),
                    Err(e) => crate::tell::note(&format!("no photo: {e}")),
                }
                UNDERWAY.fetch_sub(1, Ordering::SeqCst);
            });
        });
    }
    /// Waits until every photo is on the disk, but never for long.
    pub fn developed(&self) {
        let start = std::time::Instant::now();
        while UNDERWAY.load(Ordering::SeqCst) > 0 && start.elapsed().as_secs() < 5 {
            let _ = self.device.poll(wgpu::PollType::wait_indefinitely());
            std::thread::sleep(std::time::Duration::from_millis(2));
        }
    }
    /// Whatever `paint` draws, as a file.
    pub fn file(&mut self, to: &Path, paint: impl FnOnce(&mut Self, &wgpu::TextureView)) -> Result<String, String> {
        let d = self.draws(paint);
        d.out.slice(..).map_async(wgpu::MapMode::Read, |r| r.expect("the picture can be read"));
        self.device.poll(wgpu::PollType::wait_indefinitely()).map_err(|e| e.to_string())?;
        let points = d.points()?;
        write(to, &points, d.size)?;
        Ok(gist(&points, d.size.0 as usize, d.size.1 as usize))
    }
    /// Draws beside the window, and asks the card for a copy.
    fn draws(&mut self, paint: impl FnOnce(&mut Self, &wgpu::TextureView)) -> Drawn {
        let (w, h) = (self.config.width, self.config.height);
        let size = wgpu::Extent3d { width: w, height: h, depth_or_array_layers: 1 };
        let picture = self.device.create_texture(&wgpu::TextureDescriptor {
            label: None,
            size,
            mip_level_count: 1,
            sample_count: 1,
            dimension: wgpu::TextureDimension::D2,
            format: self.config.format,
            usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC,
            view_formats: &[],
        });
        paint(self, &picture.create_view(&Default::default()));
        // rows are read back with padding to 256 bytes
        let row = (w * 4).next_multiple_of(256);
        let out = self.device.create_buffer(&wgpu::BufferDescriptor {
            label: None,
            size: (row * h) as u64,
            usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ,
            mapped_at_creation: false,
        });
        let mut enc = self.device.create_command_encoder(&Default::default());
        enc.copy_texture_to_buffer(
            picture.as_image_copy(),
            wgpu::TexelCopyBufferInfo {
                buffer: &out,
                layout: wgpu::TexelCopyBufferLayout { offset: 0, bytes_per_row: Some(row), rows_per_image: None },
            },
            size,
        );
        self.queue.submit([enc.finish()]);
        // a window has red and blue the other way round
        let turned = matches!(self.config.format, wgpu::TextureFormat::Bgra8Unorm | wgpu::TextureFormat::Bgra8UnormSrgb);
        Drawn { out, size: (w, h), row, turned }
    }
}

/// How a picture looks from far away: the mean colour of 24 by 12 fields. Two computers never draw every point the same,
/// but this has to agree.
fn gist(pixels: &[u8], w: usize, h: usize) -> String {
    let mut sums = [[0u64; 4]; 24 * 12];
    for (i, p) in pixels.chunks_exact(4).enumerate() {
        let s = &mut sums[(i / w) * 12 / h * 24 + (i % w) * 24 / w];
        for c in 0..3 {
            s[c] += p[c] as u64;
        }
        s[3] += 1;
    }
    sums.iter().flat_map(|s| (0..3).map(|c| format!("{:02x}", s[c] / s[3].max(1)))).collect()
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_smaller_picture_is_the_mean_of_the_larger_one() {
        let p: Vec<u8> = [[0, 0, 0, 255], [200, 100, 50, 255], [0, 0, 0, 255], [200, 100, 50, 255]].concat();
        let (q, size) = super::smaller([p.clone(), p.clone()].concat(), (4, 2), 2);
        assert_eq!((q, size), ([[100, 50, 25, 255], [100, 50, 25, 255]].concat(), (2, 1)));
        assert_eq!(super::smaller(p.clone(), (4, 1), 0), (p.clone(), (4, 1)));
        assert_eq!(super::middle([p.clone(), p.clone()].concat(), (4, 2), 0.5), ([[200, 100, 50, 255], [0, 0, 0, 255]].concat(), (2, 1)));
        assert_eq!(super::middle(p.clone(), (4, 1), 1.0), (p, (4, 1)));
    }
    #[test]
    fn a_picture_from_far_away() {
        let (w, h) = (48, 24);
        let pixels: Vec<u8> = (0..w * h).flat_map(|i| if i % w < w / 2 { [255, 0, 16, 255] } else { [0, 128, 0, 255] }).collect();
        let g = super::gist(&pixels, w, h);
        assert_eq!(g.len(), 24 * 12 * 6);
        assert!(g.starts_with("ff0010") && g.ends_with("008000"));
    }
}
