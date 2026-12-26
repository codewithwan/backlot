//! Words on lines. A text is made of runs, each with its own size and colour, as in "press [E] to eat".
use super::font::Fonts;
use bytemuck::{Pod, Zeroable};

#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable, Default, Debug)]
pub struct Ink {
    /// Size, weight, leaning, room between letters.
    pub face: [f32; 4],
    pub color: [f32; 4],
    pub outline: [f32; 4],
    /// Thickness of the outline, digits all equally wide, thickness of the edge of the box around it, round corners of that box.
    pub more: [f32; 4],
    /// A box around the run, as for a key: its colour, its edge, room inside (sideways, above and below), room outside, how far down.
    pub fill: [f32; 4],
    pub edge: [f32; 4],
    pub room: [f32; 4],
}
pub struct Text {
    pub runs: Vec<(String, Ink)>,
    pub height: f32,
    /// 0 = left, 1 = middle, 2 = right.
    pub align: u32,
    pub wraps: bool,
    /// Lines of about the same length.
    pub even: bool,
    /// Ends in dots when there is no room.
    pub dots: bool,
    /// The same words once more behind it: colour and how far away.
    pub shade: [f32; 4],
    pub shade_at: (f32, f32),
}
#[derive(Clone, Copy)]
pub struct Glyph {
    pub c: char,
    pub run: usize,
    pub x: f32,
    pub wide: f32,
}
#[derive(Default)]
pub struct Row {
    pub glyphs: Vec<Glyph>,
    pub wide: f32,
    pub top: f32,
    /// Where the letters stand, from the top of the row.
    pub base: f32,
}

impl Text {
    fn wide(&self, fonts: &Fonts, run: usize, c: char, before: Option<char>) -> f32 {
        let i = &self.runs[run].1;
        let (f, size) = (fonts.pick(i.face[1]).0, i.face[0]);
        let own = if i.more[1] > 0.0 && c.is_ascii_digit() { fonts.wide(f, '0', size) } else { fonts.wide(f, c, size) };
        own + before.map_or(0.0, |b| fonts.kern(f, b, c, size)) + i.face[3]
    }
    /// Every letter in one long row, or in more where the text asks for them.
    fn letters(&self, fonts: &Fonts) -> Vec<Vec<Glyph>> {
        let (mut rows, mut before) = (vec![vec![]], None);
        for (run, (text, ink)) in self.runs.iter().enumerate() {
            let last = text.chars().count().saturating_sub(1);
            let around = ink.room[0] + ink.room[2] + ink.more[2];
            for (i, c) in text.chars().enumerate() {
                if c == '\n' {
                    rows.push(vec![]);
                    before = None;
                    continue;
                }
                let mut wide = self.wide(fonts, run, c, before);
                // the room of a key counts with its first and last letter
                let x = if i == 0 { around } else { 0.0 };
                wide += x + if i == last { around } else { 0.0 };
                rows.last_mut().unwrap().push(Glyph { c, run, x, wide });
                before = Some(c);
            }
        }
        rows
    }
    fn rows(&self, letters: &[Vec<Glyph>], width: f32) -> Vec<Vec<Glyph>> {
        let mut out = vec![];
        for all in letters {
            let (mut row, mut wide, mut space): (Vec<Glyph>, f32, Option<usize>) = (vec![], 0.0, None);
            for g in all {
                if wide + g.wide > width + 0.01 && g.c != ' ' && self.wraps {
                    if let Some(at) = space {
                        let rest = row.split_off(at + 1);
                        row.pop();
                        out.push(std::mem::replace(&mut row, rest));
                        wide = row.iter().map(|q| q.wide).sum();
                        space = None;
                    }
                }
                if g.c == ' ' {
                    space = Some(row.len());
                }
                row.push(*g);
                wide += g.wide;
            }
            while row.last().is_some_and(|g| g.c == ' ') {
                row.pop();
            }
            out.push(row);
        }
        out
    }
    fn shorten(&self, fonts: &Fonts, row: &mut Vec<Glyph>, width: f32) {
        let sum = |r: &[Glyph]| r.iter().map(|g| g.wide).sum::<f32>();
        if !self.dots || sum(row) <= width + 0.5 || row.is_empty() {
            return;
        }
        let run = row[0].run;
        let dot = self.wide(fonts, run, '…', None);
        while !row.is_empty() && sum(row) + dot > width {
            row.pop();
        }
        row.push(Glyph { c: '…', run, x: 0.0, wide: dot });
    }
    pub fn lay(&self, fonts: &Fonts, width: Option<f32>) -> Vec<Row> {
        let letters = self.letters(fonts);
        let mut room = width.unwrap_or(f32::INFINITY);
        let mut rows = self.rows(&letters, room);
        if self.even && rows.len() > 1 && room.is_finite() {
            // the narrowest width that needs no further row
            let (mut a, mut b) = (0.0, room);
            for _ in 0..12 {
                let m = (a + b) / 2.0;
                let fits = |r: &Vec<Glyph>| r.iter().map(|g| g.wide).sum::<f32>() <= m + 0.01;
                let q = self.rows(&letters, m);
                if q.len() <= rows.len() && q.iter().all(fits) { b = m } else { a = m }
            }
            room = b;
            rows = self.rows(&letters, room);
        }
        let mut top = 0.0;
        rows.into_iter()
            .map(|mut glyphs| {
                self.shorten(fonts, &mut glyphs, room);
                let (mut x, mut up, mut down) = (0.0, 0.0_f32, 0.0_f32);
                for g in &mut glyphs {
                    let i = &self.runs[g.run].1;
                    let (a, d) = fonts.rise(fonts.pick(i.face[1]).0, i.face[0]);
                    (up, down) = (up.max(a), down.max(d));
                    let start = x;
                    x += g.wide;
                    g.x += start;
                }
                if glyphs.is_empty() {
                    (up, down) = self.runs.first().map_or((0.0, 0.0), |r| fonts.rise(0, r.1.face[0]));
                }
                let row = Row { glyphs, wide: x, top, base: (self.height - up - down) / 2.0 + up };
                top += self.height;
                row
            })
            .collect()
    }
    pub fn measure(&self, fonts: &Fonts, width: Option<f32>) -> (f32, f32) {
        if self.runs.iter().all(|r| r.0.is_empty()) {
            return (0.0, 0.0);
        }
        let rows = self.lay(fonts, width);
        (rows.iter().fold(0.0_f32, |a, r| a.max(r.wide)).ceil(), rows.len() as f32 * self.height)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn text(words: &str) -> Text {
        let ink = Ink { face: [16.0, 400.0, 0.0, 0.0], ..Default::default() };
        Text { runs: vec![(words.into(), ink)], height: 20.0, align: 0, wraps: true, even: false, dots: false, shade: [0.0; 4], shade_at: (0.0, 0.0) }
    }
    fn read(rows: &[Row]) -> Vec<String> {
        rows.iter().map(|r| r.glyphs.iter().map(|g| g.c).collect()).collect()
    }
    #[test]
    fn words_go_on_the_next_line_when_there_is_no_room() {
        let (f, t) = (Fonts::new(), text("one two three four"));
        let whole = t.measure(&f, None);
        assert_eq!(whole.1, 20.0);
        let rows = t.lay(&f, Some(whole.0 * 0.6));
        assert_eq!(read(&rows), ["one two", "three four"]);
        assert!(rows.iter().all(|r| r.wide <= whole.0 * 0.6 + 0.01));
    }
    #[test]
    fn a_line_that_may_not_break_ends_in_dots() {
        let f = Fonts::new();
        let t = Text { wraps: false, dots: true, ..text("a very long name of a thing") };
        let rows = t.lay(&f, Some(80.0));
        assert_eq!(rows.len(), 1);
        assert!(read(&rows)[0].ends_with('…') && rows[0].wide <= 80.5);
    }
    #[test]
    fn a_new_line_is_a_new_line() {
        assert_eq!(read(&text("a\nb").lay(&Fonts::new(), None)), ["a", "b"]);
    }
}
