//! What one box looks like, as rectangles for the card: its shadow, its colour, what is in it, its edge.
use super::quads::{Quad, kind};
use super::text::{Ink, Row, Text};
use super::{Inside, Ui, walk::Around};

/// Something that grows or shrinks for a moment is not drawn anew for every size on the way, only for a few.
fn steps(k: f32) -> f32 {
    if (k - 1.0).abs() < 0.01 { 1.0 } else { ((k.clamp(0.25, 4.0).log2() * 2.0).ceil() / 2.0).exp2() }
}
impl Ui {
    fn quad(&self, a: &Around, at: [f32; 4], color: [f32; 4], what: f32) -> Quad {
        let grey = |c: [f32; 4]| {
            let l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;
            let f = |v: f32| ((l + (v - l) * a.bright[1]) * a.bright[0]).clamp(0.0, 1.0);
            [f(c[0]), f(c[1]), f(c[2]), c[3] * a.seen]
        };
        let [m0, m1, m2, m3, x, y] = a.flat.0;
        Quad { at, turn: [m0, m1, m2, m3], push: [x, y, 0.0, 0.0], clip: a.clip, color: grey(color), kind: [what, 0.0, 0.0, 0.0], ..Default::default() }
    }
    pub fn face(&mut self, id: u32, a: &Around, w: f32, h: f32) {
        let p = self.nodes[&id].paint;
        let round = p.round.map(|r| if r < 0.0 { -r * w.min(h) } else { r }.min(w.min(h) / 2.0));
        let whole = [0.0, 0.0, w, h];
        if p.shadow[3] > 0.0 {
            let [x, y, blur, grow] = p.shadow_at;
            let mut q = self.quad(a, [x - grow, y - grow, w + 2.0 * grow, h + 2.0 * grow], p.shadow, kind::SHADOW);
            q.round = round.map(|r| if r > 0.0 { r + grow } else { 0.0 });
            q.kind[1] = blur;
            self.quads.push(q);
        }
        if p.fill[3] > 0.0 || p.fill2[3] > 0.0 {
            let mut q = self.quad(a, whole, p.fill, kind::BOX);
            q.round = round;
            q.color2 = self.quad(a, whole, p.fill2, 0.0).color;
            q.more = p.blend;
            q.arc = [p.arc[0], p.arc[1], 0.0, 0.0];
            self.quads.push(q);
        }
        if p.inner[3] > 0.0 {
            let [x, y, blur, grow] = p.inner_at;
            let mut q = self.quad(a, whole, p.inner, kind::INNER);
            q.round = round;
            q.more = [x, y, blur, grow];
            self.quads.push(q);
        }
        self.contents(id, a, w, h, round);
        if p.edge[3] > 0.0 && p.edges != [0.0; 4] {
            let mut q = self.quad(a, whole, p.edge, kind::EDGE);
            q.round = round;
            q.more = p.edges;
            q.arc = [p.arc[0], p.arc[1], 0.0, 0.0];
            self.quads.push(q);
        }
        if p.line[3] > 0.0 && p.line_at[0] > 0.0 {
            let [thick, off, ..] = p.line_at;
            let far = thick + off;
            let mut q = self.quad(a, [-far, -far, w + 2.0 * far, h + 2.0 * far], p.line, kind::EDGE);
            q.round = round.map(|r| if r > 0.0 { r + far } else { 0.0 });
            q.more = [thick; 4];
            self.quads.push(q);
        }
    }
    fn contents(&mut self, id: u32, a: &Around, w: f32, h: f32, round: [f32; 4]) {
        let n = &self.nodes[&id];
        let Ok(l) = self.tree.layout(n.place) else { return };
        let (x, y) = (l.padding.left + l.border.left, l.padding.top + l.border.top);
        let (iw, ih) = (w - x - l.padding.right - l.border.right, h - y - l.padding.bottom - l.border.bottom);
        let piece = match &n.inside {
            Inside::Boxes => return,
            Inside::Hole => {
                self.holes.push(id);
                return self.parts.push(self.quads.len() as u32);
            }
            Inside::Text(t) => {
                let (rows, mut out) = (t.lay(&self.fonts, Some(iw)), vec![]);
                Self::words(self, t, &rows, a, x, y, iw, &mut out);
                self.quads.extend(out);
                return self.fetch(id);
            }
            Inside::Canvas(c) => self.atlas.canvas_at(*c),
            Inside::Picture { key, .. } => {
                // as many points as it really covers, turned ones included
                let k = self.scale * steps(a.flat.0[0].hypot(a.flat.0[1]));
                let (key, pw, ph) = (key.clone(), (iw * k).round().max(1.0), (ih * k).round().max(1.0));
                self.atlas.picture(&key, pw.min(1024.0) as u32, ph.min(1024.0) as u32)
            }
        };
        if let Some(p) = piece {
            let mut q = self.quad(a, [x, y, iw, ih], [1.0; 4], kind::PICTURE);
            q.sheet = [p.x as f32, p.y as f32, p.w as f32, p.h as f32];
            q.round = round.map(|r| (r - x).max(0.0));
            self.quads.push(q);
        }
    }
    /// Letters that are seen for the first time get their place on the sheet, and the quads that wait for them learn where.
    fn fetch(&mut self, id: u32) {
        let Inside::Text(t) = &self.nodes[&id].inside else { return };
        let mut want: Vec<(usize, char)> = vec![];
        for (words, ink) in &t.runs {
            let f = self.fonts.pick(ink.face[1]).0;
            want.extend(words.chars().chain(['…']).map(|c| (f, c)));
        }
        for (f, c) in want {
            self.atlas.letter(&self.fonts, f, c);
        }
        for q in self.quads.iter_mut().rev().take_while(|q| q.kind[0] >= kind::LETTER || q.kind[3] == 1.0) {
            if q.kind[0] == kind::LETTER {
                let p = self.atlas.letter(&self.fonts, q.arc[2] as usize, char::from_u32(q.arc[3] as u32).unwrap_or(' '));
                q.sheet = [p.x as f32, p.y as f32, p.w as f32, p.h as f32];
            }
        }
    }
    #[allow(clippy::too_many_arguments)]
    fn words(&self, t: &Text, rows: &[Row], a: &Around, x: f32, y: f32, w: f32, out: &mut Vec<Quad>) {
        // first a shade behind it, then the outline, then the letters
        for layer in [0, 1, 2] {
            let (outline, shade) = (layer < 2, layer == 0);
            if shade && t.shade[3] <= 0.0 {
                continue;
            }
            let (x, y) = if shade { (x + t.shade_at.0, y + t.shade_at.1) } else { (x, y) };
            for r in rows {
                let left = x + (w - r.wide) * [0.0, 0.5, 1.0][t.align.min(2) as usize];
                if layer == 1 {
                    self.keys(t, r, a, left, y, out);
                }
                for g in &r.glyphs {
                    let ink = &t.runs[g.run].1;
                    if g.c == ' ' || (outline && ink.more[0] <= 0.0) {
                        continue;
                    }
                    let mut q = self.letter(ink, g.c, a, left + g.x, y + r.top + r.base + ink.room[3], outline);
                    if shade {
                        q.color = self.quad(a, [0.0; 4], t.shade, 0.0).color;
                    }
                    out.push(q);
                }
            }
        }
    }
    fn letter(&self, ink: &Ink, c: char, a: &Around, x: f32, base: f32, outline: bool) -> Quad {
        let (size, (f, bold)) = (ink.face[0], self.fonts.pick(ink.face[1]));
        let (sx, sy, sw, sh) = self.fonts.seat(f, c);
        let k = size / super::font::EM;
        let at = [x + sx * size, base + sy * size, sw as f32 * k, sh as f32 * k];
        let mut q = self.quad(a, at, if outline { ink.outline } else { ink.color }, kind::LETTER);
        // how far the edge is moved out, in points of the sheet
        q.kind[1] = bold * super::font::EM + if outline { ink.more[0] / 2.0 / k } else { 0.0 };
        q.kind[2] = k;
        q.kind[3] = ink.face[2];
        q.arc = [0.0, 0.0, f as f32, c as u32 as f32];
        q
    }
    /// The boxes around words that are a key or a small label.
    fn keys(&self, t: &Text, r: &Row, a: &Around, left: f32, y: f32, out: &mut Vec<Quad>) {
        for (i, (_, ink)) in t.runs.iter().enumerate() {
            if ink.fill[3] <= 0.0 && ink.edge[3] <= 0.0 {
                continue;
            }
            let mut of = r.glyphs.iter().filter(|g| g.run == i);
            let Some(first) = of.next() else { continue };
            let last = of.next_back().unwrap_or(first);
            let (up, down) = self.fonts.rise(self.fonts.pick(ink.face[1]).0, ink.face[0]);
            let base = y + r.top + r.base + ink.room[3];
            // a single letter carries the room of both sides, and its own place already counts the left one
            let twice = if std::ptr::eq(first, last) { ink.room[0] + ink.room[2] + ink.more[2] } else { 0.0 };
            let (x0, x1) = (left + first.x - ink.room[0] - ink.more[2], left + last.x + last.wide - twice - ink.room[2]);
            let (y0, y1) = (base - up - ink.room[1] - ink.more[2], base + down + ink.room[1] + ink.more[2]);
            let at = [x0, y0, x1 - x0, y1 - y0];
            for (color, what, more) in [(ink.fill, kind::BOX, [0.0; 4]), (ink.edge, kind::EDGE, [ink.more[2]; 4])] {
                let mut q = self.quad(a, at, color, what);
                (q.round, q.more, q.kind[3]) = ([ink.more[3]; 4], more, 1.0);
                out.push(q);
            }
        }
    }
}

