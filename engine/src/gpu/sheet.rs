//! Pictures the game draws for itself before the one that is shown: how far a lamp sees, for shadows, and what a mirror shows.
use super::{DEPTH, Gpu, Layers, Texture};

pub struct Sheet {
    pub size: (u32, u32),
    pub view: wgpu::TextureView,
    pub on: Kind,
}
/// A mirror has smooth edges. What a lamp sees are numbers in the colours: those may never be mixed.
pub enum Kind {
    Smooth(Layers),
    Exact(wgpu::TextureView),
}
impl Gpu {
    /// Room for a picture of this size under this name. A material reads it like any other.
    pub fn sheet(&mut self, id: u32, w: u32, h: u32, smooth: bool) {
        let most = self.device.limits().max_texture_dimension_2d;
        let size = (w.clamp(1, most), h.clamp(1, most));
        if self.sheets.get(&id).is_some_and(|s| s.size == size && matches!(s.on, Kind::Smooth(_)) == smooth) {
            return;
        }
        let (w, h) = size;
        let view = self.picture(w, h, self.config.format);
        let on = if smooth { Kind::Smooth(self.layers_of(w, h)) } else { Kind::Exact(self.picture(w, h, DEPTH)) };
        let group = self.group(&view, false);
        self.textures.insert(id, Texture { group, view: view.clone(), sharp: false });
        self.sheets.insert(id, Sheet { size, view, on });
        self.more.borrow_mut().clear();
    }
    /// Everything a material reads besides its first picture. Missing ones are white.
    pub fn others(device: &wgpu::Device) -> wgpu::BindGroupLayout {
        let entries: Vec<_> = (0..super::OTHERS * 2)
            .map(|binding| wgpu::BindGroupLayoutEntry {
                binding,
                visibility: wgpu::ShaderStages::VERTEX_FRAGMENT,
                ty: if binding % 2 == 0 {
                    wgpu::BindingType::Texture {
                        sample_type: wgpu::TextureSampleType::Float { filterable: true },
                        view_dimension: wgpu::TextureViewDimension::D2,
                        multisampled: false,
                    }
                } else {
                    wgpu::BindingType::Sampler(wgpu::SamplerBindingType::Filtering)
                },
                count: None,
            })
            .collect();
        device.create_bind_group_layout(&wgpu::BindGroupLayoutDescriptor { label: None, entries: &entries })
    }
    /// The same handful of pictures is asked for by many things, so it is put together once.
    pub fn handful(&self, ids: Vec<u32>) -> wgpu::BindGroup {
        if let Some(g) = self.more.borrow().get(&ids) {
            return g.clone();
        }
        let samplers = [self.reader(false), self.reader(true)];
        let of = |i: u32| ids.get(i as usize).and_then(|id| self.textures.get(id)).unwrap_or(&self.textures[&0]);
        let entries: Vec<_> = (0..super::OTHERS * 2)
            .map(|binding| {
                let t = of(binding / 2);
                wgpu::BindGroupEntry {
                    binding,
                    resource: if binding % 2 == 0 {
                        wgpu::BindingResource::TextureView(&t.view)
                    } else {
                        wgpu::BindingResource::Sampler(&samplers[t.sharp as usize])
                    },
                }
            })
            .collect();
        let made = self.device.create_bind_group(&wgpu::BindGroupDescriptor { label: None, layout: &self.extra, entries: &entries });
        self.more.borrow_mut().insert(ids, made.clone());
        made
    }
}
/// A picture and its copies, each half as large as the one before, down to a single point.
pub fn smaller(mut w: usize, mut h: usize, data: &[u8]) -> Vec<Vec<u8>> {
    let mut all = vec![data.to_vec()];
    while w > 1 || h > 1 {
        let from = &all[all.len() - 1];
        let (wide, high) = ((w / 2).max(1), (h / 2).max(1));
        let mut to = Vec::with_capacity(wide * high * 4);
        for y in 0..high {
            for x in 0..wide {
                for c in 0..4 {
                    let at = |i: usize, j: usize| from[((y * 2 + j).min(h - 1) * w + (x * 2 + i).min(w - 1)) * 4 + c] as u32;
                    to.push(((at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1) + 2) / 4) as u8);
                }
            }
        }
        all.push(to);
        (w, h) = (wide, high);
    }
    all
}
#[cfg(test)]
mod tests {
    #[test]
    fn a_picture_gets_smaller_down_to_one_point() {
        let all = super::smaller(4, 2, &[8; 32]);
        assert_eq!(all.iter().map(Vec::len).collect::<Vec<_>>(), [32, 8, 4]);
        assert_eq!(all[2], [8; 4]);
        assert_eq!(super::smaller(2, 1, &[0, 0, 0, 0, 10, 20, 30, 255])[1], [5, 10, 15, 128]);
    }
}
