//! Two large sheets on the card: one with letters, one with pictures. Everything is drawn from them in one go.
use super::font::{Ahead, Fonts};
use resvg::{tiny_skia, usvg};
use std::collections::HashMap;

pub const SHEET: u32 = 2048;
/// A piece of a sheet, in its own points.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Piece {
    pub x: u32,
    pub y: u32,
    pub w: u32,
    pub h: u32,
}
/// Fills a sheet row by row.
#[derive(Default)]
struct Shelf {
    x: u32,
    y: u32,
    tall: u32,
}
impl Shelf {
    fn room(&mut self, w: u32, h: u32) -> Option<Piece> {
        if self.x + w + 1 > SHEET {
            (self.x, self.y, self.tall) = (0, self.y + self.tall + 1, 0);
        }
        if w + 1 > SHEET || self.y + h + 1 > SHEET {
            return None;
        }
        let p = Piece { x: self.x, y: self.y, w, h };
        self.x += w + 1;
        self.tall = self.tall.max(h);
        Some(p)
    }
}
/// Something that still has to go to the card.
pub struct News {
    pub letters: bool,
    pub at: Piece,
    pub data: Vec<u8>,
}
#[derive(Default)]
pub struct Atlas {
    letters: Shelf,
    pictures: Shelf,
    pub ahead: Ahead,
    known: HashMap<(usize, char), Piece>,
    drawn: HashMap<(String, u32, u32), Option<Piece>>,
    canvases: HashMap<u32, Piece>,
    pub news: Vec<News>,
    /// Something found no room among the pictures.
    pub full: bool,
}
/// A drawing as numbers for the card: colours are not mixed with how much is seen through.
fn plain(map: &tiny_skia::Pixmap) -> Vec<u8> {
    map.pixels().iter().map(|p| p.demultiply()).flat_map(|c| [c.red(), c.green(), c.blue(), c.alpha()]).collect()
}
impl Atlas {
    pub fn letter(&mut self, fonts: &Fonts, font: usize, c: char) -> Piece {
        if let Some(p) = self.known.get(&(font, c)) {
            return *p;
        }
        let had = self.ahead.lock().ok().and_then(|mut a| a.remove(&(font, c)));
        let l = had.unwrap_or_else(|| fonts.draw(font, c));
        let at = self.letters.room(l.w as u32, l.h as u32).unwrap_or_default();
        if at.w > 0 {
            self.news.push(News { letters: true, at, data: l.map });
        }
        self.known.insert((font, c), at);
        at
    }
    /// A drawing (SVG or PNG in it) at exactly this size on the screen.
    pub fn picture(&mut self, svg: &str, w: u32, h: u32) -> Option<Piece> {
        let key = (svg.to_string(), w, h);
        if let Some(p) = self.drawn.get(&key) {
            return *p;
        }
        let made = self.render(svg, w, h);
        self.drawn.insert(key, made);
        made
    }
    fn place(&mut self, w: u32, h: u32) -> Option<Piece> {
        let p = self.pictures.room(w, h);
        // one that is too large for an empty sheet will never fit
        self.full |= p.is_none() && w < SHEET && h < SHEET;
        p
    }
    /// Starts the sheet with pictures afresh, and says which canvases were on it.
    pub fn clear(&mut self) -> Vec<u32> {
        (self.pictures, self.full) = (Shelf::default(), false);
        self.drawn.clear();
        self.news.retain(|n| n.letters);
        self.canvases.drain().map(|(id, _)| id).collect()
    }
    fn render(&mut self, svg: &str, w: u32, h: u32) -> Option<Piece> {
        let tree = usvg::Tree::from_str(svg, &Default::default(), &Default::default()).ok()?;
        let mut map = tiny_skia::Pixmap::new(w.max(1), h.max(1))?;
        let (sx, sy) = (w as f32 / tree.size().width(), h as f32 / tree.size().height());
        let k = sx.min(sy);
        let to = tiny_skia::Transform::from_translate((w as f32 - tree.size().width() * k) / 2.0, (h as f32 - tree.size().height() * k) / 2.0);
        resvg::render(&tree, to.pre_scale(k, k), &mut map.as_mut());
        let at = self.place(w, h)?;
        self.news.push(News { letters: false, at, data: plain(&map) });
        Some(at)
    }
    pub fn canvas(&mut self, id: u32, map: &tiny_skia::Pixmap) {
        let (w, h) = (map.width(), map.height());
        let had = self.canvases.get(&id).copied().filter(|p| (p.w, p.h) == (w, h));
        if let Some(at) = had.or_else(|| self.place(w, h)) {
            self.canvases.insert(id, at);
            self.news.push(News { letters: false, at, data: plain(map) });
        }
    }
    pub fn canvas_at(&self, id: u32) -> Option<Piece> {
        self.canvases.get(&id).copied()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pieces_never_lie_on_each_other() {
        let mut s = Shelf::default();
        let all: Vec<Piece> = (0..400).filter_map(|i| s.room(40 + i % 90, 30 + i % 50)).collect();
        for (i, a) in all.iter().enumerate() {
            assert!(a.x + a.w <= SHEET && a.y + a.h <= SHEET);
            for b in &all[i + 1..] {
                assert!(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
            }
        }
    }
    #[test]
    fn a_full_sheet_starts_afresh() {
        let mut a = Atlas::default();
        let svg = |i: u32| format!(r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M{i} 2h20v20H2z"/></svg>"##);
        let mut i = 0;
        while !a.full && i < 1000 {
            a.picture(&svg(i), 400, 400);
            i += 1;
        }
        assert!(a.full && i > 20);
        a.clear();
        assert!(a.news.is_empty() && a.picture(&svg(i), 400, 400).is_some());
    }
    #[test]
    fn an_icon_is_drawn_once() {
        let mut a = Atlas::default();
        let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path d="M2 2h20v20H2z" fill="#fff"/></svg>"##;
        let p = a.picture(svg, 24, 24);
        assert!(p.is_some() && p == a.picture(svg, 24, 24));
        assert_eq!(a.news.len(), 1);
        assert_eq!(a.news[0].data[(12 * 24 + 12) * 4 + 3], 255);
    }
}
