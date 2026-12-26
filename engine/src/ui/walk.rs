//! Walks over the boxes, from the back to the front. The same walk draws them and finds out what a finger touches.
use super::{Paint, ROOT, Ui};

/// Turning, stretching and moving in the plane: x' = a x + c y + e, y' = b x + d y + f.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Flat(pub [f32; 6]);
impl Flat {
    const NONE: Self = Self([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);
    fn then(self, i: Self) -> Self {
        let ([a, b, c, d, e, f], q) = (self.0, i.0);
        Self([
            a * q[0] + c * q[1],
            b * q[0] + d * q[1],
            a * q[2] + c * q[3],
            b * q[2] + d * q[3],
            a * q[4] + c * q[5] + e,
            b * q[4] + d * q[5] + f,
        ])
    }
    fn to(x: f32, y: f32) -> Self {
        Self([1.0, 0.0, 0.0, 1.0, x, y])
    }
    pub fn put(&self, x: f32, y: f32) -> (f32, f32) {
        let [a, b, c, d, e, f] = self.0;
        (a * x + c * y + e, b * x + d * y + f)
    }
    fn back(&self, x: f32, y: f32) -> Option<(f32, f32)> {
        let [a, b, c, d, e, f] = self.0;
        let det = a * d - b * c;
        (det.abs() > 1e-6).then(|| ((d * (x - e) - c * (y - f)) / det, (a * (y - f) - b * (x - e)) / det))
    }
}
/// What a box hands down to everything inside it.
#[derive(Clone, Copy)]
pub struct Around {
    pub flat: Flat,
    /// Left, top, right, bottom on the screen: nothing is seen outside.
    pub clip: [f32; 4],
    pub seen: f32,
    pub bright: [f32; 2],
}
fn less(a: [f32; 4], b: [f32; 4]) -> [f32; 4] {
    [a[0].max(b[0]), a[1].max(b[1]), a[2].min(b[2]), a[3].min(b[3])]
}
/// The upright box around a turned one.
fn hull(f: &Flat, q: [f32; 4]) -> [f32; 4] {
    let p = [f.put(q[0], q[1]), f.put(q[2], q[1]), f.put(q[0], q[3]), f.put(q[2], q[3])];
    p.iter().fold([f32::MAX, f32::MAX, f32::MIN, f32::MIN], |a, p| [a[0].min(p.0), a[1].min(p.1), a[2].max(p.0), a[3].max(p.1)])
}
fn own(p: &Paint, x: f32, y: f32, w: f32, h: f32) -> Flat {
    let (px, py) = (p.pivot[0] * w, p.pivot[1] * h);
    let [a, b, c, d] = p.matrix;
    Flat::to(x + p.shift[0] + p.shift[2] * w + px, y + p.shift[1] + p.shift[3] * h + py)
        .then(Flat([a, b, c, d, 0.0, 0.0]))
        .then(Flat::to(-px, -py))
}

impl Ui {
    /// Everything in a box, the lower layers first. Boxes with a place of their own lie above those in the flow.
    fn stack(&self, id: u32) -> Vec<u32> {
        let mut kids = self.nodes[&id].kids.clone();
        let layer = |k: &u32| self.nodes.get(k).map_or(0.0, |n| if n.paint.arc[3] > 0.0 { n.paint.pivot[3] * 2.0 + 1.0 } else { 0.0 });
        kids.sort_by(|a, b| layer(a).total_cmp(&layer(b)));
        kids
    }
    fn enter(&self, id: u32, a: &Around) -> Option<(Around, f32, f32)> {
        let n = self.nodes.get(&id)?;
        let l = self.tree.layout(n.place).ok()?;
        if self.tree.style(n.place).is_ok_and(|s| s.display == taffy::Display::None) {
            return None;
        }
        let (w, h, p) = (l.size.width, l.size.height, &n.paint);
        let flat = a.flat.then(own(p, l.location.x, l.location.y, w, h));
        let mut clip = a.clip;
        if p.cut != [0.0; 4] {
            clip = less(clip, hull(&flat, [p.cut[3] * w, p.cut[0] * h, w - p.cut[1] * w, h - p.cut[2] * h]));
        }
        let bright = [a.bright[0] * p.state[2], a.bright[1] * p.state[3]];
        Some((Around { flat, clip, seen: a.seen * p.pivot[2], bright }, w, h))
    }
    fn start(&self) -> Around {
        Around { flat: Flat::NONE, clip: [0.0, 0.0, self.size.0, self.size.1], seen: 1.0, bright: [1.0, 1.0] }
    }
    /// What the boxes inside get: moved by the scrolling, and cut at the edge when nothing may stick out.
    fn down(&self, id: u32, a: &Around, w: f32, h: f32) -> Around {
        let (n, mut to) = (&self.nodes[&id], *a);
        if n.paint.arc[2] > 0.0 {
            let e = n.paint.edges;
            to.clip = less(a.clip, hull(&a.flat, [e[3], e[0], w - e[1], h - e[2]]));
        }
        to.flat = a.flat.then(Flat::to(-n.scroll.0, -n.scroll.1));
        to
    }
    pub fn build(&mut self) {
        self.quads.clear();
        (self.parts, self.holes) = (vec![0], vec![]);
        self.walk(ROOT, &self.start());
    }
    fn walk(&mut self, id: u32, up: &Around) {
        let Some((a, w, h)) = self.enter(id, up) else { return };
        if a.seen < 0.004 || a.clip[2] <= a.clip[0] || a.clip[3] <= a.clip[1] {
            return;
        }
        let shown = self.nodes[&id].paint.state[0] > 0.0;
        if shown {
            self.face(id, &a, w, h);
        }
        for k in self.stack(id) {
            self.walk(k, &self.down(id, &a, w, h));
        }
    }
    /// The topmost box under a point of the screen.
    pub fn hit(&self, x: f32, y: f32) -> u32 {
        self.touch(ROOT, &self.start(), x, y).unwrap_or(0)
    }
    fn touch(&self, id: u32, up: &Around, x: f32, y: f32) -> Option<u32> {
        let (a, w, h) = self.enter(id, up)?;
        let to = self.down(id, &a, w, h);
        for k in self.stack(id).into_iter().rev() {
            if let Some(found) = self.touch(k, &to, x, y) {
                return Some(found);
            }
        }
        let p = &self.nodes[&id].paint;
        let (lx, ly) = a.flat.back(x, y)?;
        let inside = lx >= 0.0 && ly >= 0.0 && lx < w && ly < h && x >= a.clip[0] && y >= a.clip[1] && x < a.clip[2] && y < a.clip[3];
        (inside && p.state[1] > 0.0 && p.state[0] > 0.0).then_some(id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ui() -> Ui {
        let mut u = Ui::new();
        u.style(ROOT, "width:200px;height:100px").unwrap();
        for id in [2, 3, 4] {
            u.make(id);
        }
        u.style(2, "position:absolute;inset:10px auto auto 10px;width:50px;height:50px").unwrap();
        u.style(3, "position:absolute;inset:30px auto auto 30px;width:50px;height:50px").unwrap();
        u.style(4, "width:20px;height:20px").unwrap();
        u.kids(ROOT, &[2, 3]);
        u.kids(2, &[4]);
        u.arrange(200.0, 100.0, 1.0);
        u
    }
    #[test]
    fn a_finger_finds_the_topmost_box() {
        let mut u = ui();
        assert_eq!(u.hit(40.0, 40.0), 3);
        assert_eq!(u.hit(15.0, 15.0), 4);
        assert_eq!(u.hit(190.0, 90.0), ROOT);
        for id in [2, 3] {
            u.nodes.get_mut(&id).unwrap().paint.arc[3] = 1.0;
        }
        u.nodes.get_mut(&2).unwrap().paint.pivot[3] = 5.0;
        assert_eq!(u.hit(40.0, 40.0), 2);
        u.nodes.get_mut(&2).unwrap().paint.state[1] = 0.0;
        assert_eq!(u.hit(50.0, 50.0), 3);
    }
    #[test]
    fn places_are_those_of_a_browser() {
        let u = ui();
        assert_eq!(u.rect(3)[..4], [30.0, 30.0, 50.0, 50.0]);
        assert_eq!(u.rect(4)[..4], [10.0, 10.0, 20.0, 20.0]);
    }
    #[test]
    fn turning_there_and_back() {
        let p = Paint { matrix: [0.0, 1.0, -1.0, 0.0], pivot: [0.5, 0.5, 1.0, 0.0], ..Default::default() };
        let f = own(&p, 10.0, 0.0, 20.0, 20.0);
        let q = f.put(0.0, 0.0);
        assert!((q.0 - 30.0).abs() < 1e-4 && q.1.abs() < 1e-4);
        let b = f.back(q.0, q.1).unwrap();
        assert!(b.0.abs() < 1e-4 && b.1.abs() < 1e-4);
    }
}
