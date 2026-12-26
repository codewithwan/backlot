//! A picture as a file, also without any window: this is how the engine is tested.
use super::{Gpu, frame::Menu};
use std::{fs::File, io::BufWriter, path::Path};

impl Gpu {
    pub fn shot(&mut self, orders: &[u32], back: [f64; 3], menu: Menu, to: &Path) -> Result<String, String> {
        self.file(to, |g, view| g.paint(orders, back, menu, view))
    }
    /// Whatever `paint` draws, as a file.
    pub fn file(&mut self, to: &Path, paint: impl FnOnce(&mut Self, &wgpu::TextureView)) -> Result<String, String> {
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
        out.slice(..).map_async(wgpu::MapMode::Read, |r| r.expect("the picture can be read"));
        self.device.poll(wgpu::PollType::wait_indefinitely()).map_err(|e| e.to_string())?;
        let data = out.slice(..).get_mapped_range().map_err(|e| e.to_string())?;
        let mut pixels: Vec<u8> = data.chunks(row as usize).flat_map(|r| &r[..(w * 4) as usize]).copied().collect();
        // a window has red and blue the other way round, and nothing of a picture is see-through
        let turned = matches!(self.config.format, wgpu::TextureFormat::Bgra8Unorm | wgpu::TextureFormat::Bgra8UnormSrgb);
        for p in pixels.chunks_exact_mut(4) {
            if turned {
                p.swap(0, 2);
            }
            p[3] = 255;
        }
        let mut e = png::Encoder::new(BufWriter::new(File::create(to).map_err(|e| e.to_string())?), w, h);
        e.set_color(png::ColorType::Rgba);
        e.write_header().and_then(|mut q| q.write_image_data(&pixels)).map_err(|e| e.to_string())?;
        Ok(gist(&pixels, w as usize, h as usize))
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
    fn a_picture_from_far_away() {
        let (w, h) = (48, 24);
        let pixels: Vec<u8> = (0..w * h).flat_map(|i| if i % w < w / 2 { [255, 0, 16, 255] } else { [0, 128, 0, 255] }).collect();
        let g = super::gist(&pixels, w, h);
        assert_eq!(g.len(), 24 * 12 * 6);
        assert!(g.starts_with("ff0010") && g.ends_with("008000"));
    }
}
