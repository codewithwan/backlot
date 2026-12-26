//! Letters. Each one is drawn once as a map of distances to its edge, so it stays sharp at any size and can have an outline.
use fontdue::{Font, FontSettings};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    thread,
};

/// Size of a letter in the map, room around it for the outline, and how far the distances reach.
pub const EM: f32 = 48.0;
pub const ROOM: usize = 10;
pub const REACH: f32 = 20.0;
/// How much larger a letter is drawn to measure it. Even.
const FINE: usize = 4;
/// Letters that are ready, by font and character.
pub type Ahead = Arc<Mutex<HashMap<(usize, char), Letter>>>;
const FILES: [(u32, &[u8]); 4] = [
    (400, include_bytes!("../../fonts/InstrumentSans-400.ttf")),
    (500, include_bytes!("../../fonts/InstrumentSans-500.ttf")),
    (600, include_bytes!("../../fonts/InstrumentSans-600.ttf")),
    (700, include_bytes!("../../fonts/InstrumentSans-700.ttf")),
];
pub struct Fonts {
    list: Vec<(u32, Font)>,
}
pub struct Letter {
    pub w: usize,
    pub h: usize,
    pub map: Vec<u8>,
}
impl Fonts {
    pub fn new() -> Self {
        let made = |&(weight, data): &(u32, &[u8])| (weight, Font::from_bytes(data, FontSettings { scale: EM, ..Default::default() }).expect("our own font"));
        Self { list: FILES.iter().map(made).collect() }
    }
    /// The nearest weight there is, and how much bolder it has to be made (in parts of its size).
    pub fn pick(&self, weight: f32) -> (usize, f32) {
        let i = self.list.iter().position(|(w, _)| *w as f32 >= weight - 1.0).unwrap_or(self.list.len() - 1);
        (i, ((weight - self.list[i].0 as f32) / 200.0 * 0.018).clamp(0.0, 0.02))
    }
    pub fn wide(&self, font: usize, c: char, size: f32) -> f32 {
        self.list[font].1.metrics(c, size).advance_width
    }
    pub fn kern(&self, font: usize, a: char, b: char, size: f32) -> f32 {
        self.list[font].1.horizontal_kern(a, b, size).unwrap_or(0.0)
    }
    /// How far it reaches above and below the line it stands on.
    pub fn rise(&self, font: usize, size: f32) -> (f32, f32) {
        let m = self.list[font].1.horizontal_line_metrics(size);
        m.map_or((size * 0.95, size * 0.25), |m| (m.ascent, -m.descent))
    }
    /// Left and top edge of the map of a letter, from the point where it stands, for a size of 1.
    pub fn seat(&self, font: usize, c: char) -> (f32, f32, usize, usize) {
        let m = self.list[font].1.metrics(c, EM);
        let r = ROOM as f32;
        ((m.xmin as f32 - r) / EM, -(m.ymin as f32 + m.height as f32 + r) / EM, m.width + 2 * ROOM, m.height + 2 * ROOM)
    }
    /// Distances are measured on a drawing several times as large, or a big letter would show the steps of a small one.
    pub fn draw(&self, font: usize, c: char) -> Letter {
        let f = &self.list[font].1;
        let (m, (fine, ink)) = (f.metrics(c, EM), f.rasterize(c, EM * FINE as f32));
        let (w, h) = (m.width + 2 * ROOM, m.height + 2 * ROOM);
        if m.width == 0 || m.height == 0 {
            return Letter { w, h, map: vec![0; w * h] };
        }
        let (n, room) = (FINE as i32, ROOM as i32);
        let (wide, high) = (w * FINE, h * FINE);
        // where the large drawing lies on the large grid
        let left = fine.xmin - (m.xmin - room) * n;
        let top = (m.ymin + m.height as i32 + room) * n - (fine.ymin + fine.height as i32);
        let (mut out, mut inn) = (vec![1e10_f32; wide * high], vec![0.0_f32; wide * high]);
        for y in 0..fine.height {
            for x in 0..fine.width {
                let a = ink[y * fine.width + x] as f32 / 255.0;
                let (gx, gy) = (x as i32 + left, y as i32 + top);
                if a <= 0.0 || gx < 0 || gy < 0 || gx as usize >= wide || gy as usize >= high {
                    continue;
                }
                let i = gy as usize * wide + gx as usize;
                (out[i], inn[i]) = if a >= 1.0 { (0.0, 1e10) } else { ((0.5 - a).max(0.0).powi(2), (a - 0.5).max(0.0).powi(2)) };
            }
        }
        spread(&mut out, wide, high);
        spread(&mut inn, wide, high);
        let far = |i: usize| (out[i].sqrt() - inn[i].sqrt()) / FINE as f32;
        let mut map = Vec::with_capacity(w * h);
        for y in 0..h {
            for x in 0..w {
                // the four in the middle of what becomes one point
                let i = (y * FINE + FINE / 2 - 1) * wide + x * FINE + FINE / 2 - 1;
                let d = (far(i) + far(i + 1) + far(i + wide) + far(i + wide + 1)) / 4.0;
                map.push(((0.5 - d / REACH) * 255.0).clamp(0.0, 255.0) as u8);
            }
        }
        Letter { w, h, map }
    }
    /// Draws the usual letters on threads of their own, so no page has to wait for the ones it shows first.
    pub fn ahead(self: &Arc<Self>) -> Ahead {
        let done = Ahead::default();
        for font in 0..self.list.len() {
            let (fonts, done) = (self.clone(), done.clone());
            thread::spawn(move || {
                for c in ' '..='~' {
                    let l = fonts.draw(font, c);
                    let Ok(mut d) = done.lock() else { return };
                    d.insert((font, c), l);
                }
            });
        }
        done
    }
}
/// Squared distance to the nearest zero, first along the columns, then along the rows (Felzenszwalb and Huttenlocher).
fn spread(grid: &mut [f32], w: usize, h: usize) {
    let mut line = vec![0.0; w.max(h)];
    for x in 0..w {
        for y in 0..h {
            line[y] = grid[y * w + x];
        }
        for (y, d) in along(&line[..h]).into_iter().enumerate() {
            grid[y * w + x] = d;
        }
    }
    for row in grid.chunks_mut(w) {
        let d = along(row);
        row.copy_from_slice(&d);
    }
}
fn along(f: &[f32]) -> Vec<f32> {
    let n = f.len();
    let (mut v, mut z, mut k) = (vec![0usize; n], vec![0.0f32; n + 1], 0usize);
    (z[0], z[1]) = (f32::NEG_INFINITY, f32::INFINITY);
    let at = |q: usize| f[q] + (q * q) as f32;
    for q in 1..n {
        loop {
            let s = (at(q) - at(v[k])) / (2 * (q - v[k])) as f32;
            if s > z[k] || k == 0 {
                k += (s > z[k]) as usize;
                (v[k], z[k], z[k + 1]) = (q, if k == 0 { f32::NEG_INFINITY } else { s }, f32::INFINITY);
                break;
            }
            k -= 1;
        }
    }
    let mut k = 0;
    (0..n)
        .map(|q| {
            while z[k + 1] < q as f32 {
                k += 1;
            }
            (q as f32 - v[k] as f32).powi(2) + f[v[k]]
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn distance_to_the_nearest_zero() {
        assert_eq!(along(&[1e10, 1e10, 0.0, 1e10]), [4.0, 1.0, 0.0, 1.0]);
        assert_eq!(along(&[0.0, 1e10, 1e10, 0.0]), [0.0, 1.0, 1.0, 0.0]);
    }
    #[test]
    fn a_letter_is_full_inside_and_empty_outside() {
        let f = Fonts::new();
        let l = f.draw(3, 'l');
        assert!(l.map[(l.h / 2) * l.w + l.w / 2] > 140);
        assert!(l.map[0] < 60);
        assert!(f.wide(0, 'm', 20.0) > f.wide(0, 'i', 20.0));
        assert!(f.draw(0, ' ').map.iter().all(|p| *p == 0));
    }
    #[test]
    fn a_round_edge_is_round() {
        // from the middle of the hole of an o outwards, the edge has to lie equally far in every direction beside it
        let l = Fonts::new().draw(3, 'O');
        let at = |x: usize, y: usize| l.map[y * l.w + x] as i32;
        for y in ROOM + 4..l.h - ROOM - 4 {
            for x in ROOM..l.w - ROOM {
                // distances change by one point a point at most: a step in the drawing would show as more
                assert!((at(x, y) - at(x - 1, y)).abs() <= 15, "{x} {y}");
            }
        }
    }
}
