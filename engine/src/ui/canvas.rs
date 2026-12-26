//! Drawings the script makes itself, such as the map: shapes with straight sides, and other drawings.
use resvg::tiny_skia::{Color, FillRule, FilterQuality, LineJoin, Paint, PathBuilder, Pixmap, PixmapPaint, Stroke, Transform};
use std::collections::HashMap;

/// An order starts with what it is, then its numbers.
const CLEAR: u32 = 0;
const FILL: u32 = 1;
const LINE: u32 = 2;
const COPY: u32 = 3;

#[derive(Default)]
pub struct Canvases(HashMap<u32, Pixmap>);
struct Orders<'a>(std::slice::Iter<'a, f32>);
impl Orders<'_> {
    fn n(&mut self) -> f32 {
        self.0.next().copied().unwrap_or(0.0)
    }
    fn color(&mut self) -> Color {
        let c = [self.n(), self.n(), self.n(), self.n()];
        Color::from_rgba(c[0].clamp(0.0, 1.0), c[1].clamp(0.0, 1.0), c[2].clamp(0.0, 1.0), c[3].clamp(0.0, 1.0)).unwrap_or(Color::BLACK)
    }
    fn path(&mut self) -> Option<resvg::tiny_skia::Path> {
        let (n, mut b) = (self.n() as usize, PathBuilder::new());
        for i in 0..n {
            let (x, y) = (self.n(), self.n());
            if i == 0 { b.move_to(x, y) } else { b.line_to(x, y) }
        }
        b.close();
        b.finish()
    }
}
impl Canvases {
    pub fn get(&self, id: u32) -> Option<&Pixmap> {
        self.0.get(&id)
    }
    /// A finished picture: four numbers from 0 to 255 for every point.
    pub fn points(&mut self, id: u32, w: u32, h: u32, data: &[u8]) {
        if let Some(mut m) = Pixmap::new(w, h).filter(|m| m.data().len() == data.len()) {
            m.data_mut().copy_from_slice(data);
            self.0.insert(id, m);
        }
    }
    pub fn forget(&mut self, id: u32) {
        self.0.remove(&id);
    }
    /// CLEAR | FILL colour n points | LINE colour thickness n points | COPY which a b c d e f
    pub fn draw(&mut self, id: u32, w: u32, h: u32, orders: &[f32]) {
        let Some(mut to) = self.0.remove(&id).filter(|m| (m.width(), m.height()) == (w, h)).or_else(|| Pixmap::new(w, h)) else { return };
        let mut o = Orders(orders.iter());
        while let Some(&what) = o.0.next() {
            match what as u32 {
                CLEAR => to.fill(Color::TRANSPARENT),
                COPY => {
                    let from = o.n() as u32;
                    let t = Transform::from_row(o.n(), o.n(), o.n(), o.n(), o.n(), o.n());
                    if let Some(p) = self.0.get(&from) {
                        let how = PixmapPaint { quality: FilterQuality::Bilinear, ..Default::default() };
                        to.draw_pixmap(0, 0, p.as_ref(), &how, t, None);
                    }
                }
                k @ (FILL | LINE) => {
                    let mut p = Paint { anti_alias: true, ..Default::default() };
                    p.set_color(o.color());
                    let width = if k == LINE { o.n() } else { 0.0 };
                    let Some(path) = o.path() else { continue };
                    if k == FILL {
                        to.fill_path(&path, &p, FillRule::Winding, Transform::identity(), None);
                    } else {
                        let s = Stroke { width, line_join: LineJoin::Miter, ..Default::default() };
                        to.stroke_path(&path, &p, &s, Transform::identity(), None);
                    }
                }
                _ => break,
            }
        }
        self.0.insert(id, to);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn shapes_land_where_they_should() {
        let mut c = Canvases::default();
        c.draw(1, 10, 10, &[0.0, 1.0, 1.0, 0.0, 0.0, 1.0, 4.0, 2.0, 2.0, 8.0, 2.0, 8.0, 8.0, 2.0, 8.0]);
        let at = |x: u32, y: u32| c.get(1).unwrap().pixel(x, y).unwrap();
        assert_eq!((at(5, 5).red(), at(5, 5).alpha(), at(0, 0).alpha()), (255, 255, 0));
    }
}
