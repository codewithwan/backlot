//! The menus: a tree of boxes that the script builds and styles. Here they get their place, their picture and their finger.
mod atlas;
pub mod canvas;
mod font;
mod ink;
mod place;
pub mod quads;
pub mod text;
mod walk;

use atlas::Atlas;
use bytemuck::{Pod, Zeroable};
use font::Fonts;
use quads::Quad;
use std::collections::HashMap;
use taffy::{AvailableSpace, NodeId, Size, TaffyTree};
use text::Text;

/// How a box looks, as the script writes it: only numbers, in this order. The other side is game/native/page/look.ts.
#[repr(C)]
#[derive(Clone, Copy, Pod, Zeroable, Default)]
pub struct Paint {
    pub fill: [f32; 4],
    pub fill2: [f32; 4],
    /// 1 = a straight blend: direction in degrees, where the first colour ends and the second starts.
    /// 2 = the first colour up to so many points and this share of the width, then the second.
    pub blend: [f32; 4],
    pub edge: [f32; 4],
    /// Thickness: top, right, bottom, left.
    pub edges: [f32; 4],
    /// Round corners in points, or below zero as a share of the size.
    pub round: [f32; 4],
    pub shadow: [f32; 4],
    pub shadow_at: [f32; 4],
    pub inner: [f32; 4],
    pub inner_at: [f32; 4],
    pub matrix: [f32; 4],
    /// In points, then as a share of its own size.
    pub shift: [f32; 4],
    /// The point it turns around (share), how much is seen through, and its layer.
    pub pivot: [f32; 4],
    /// Shown, can be touched, brightness, strength of colour.
    pub state: [f32; 4],
    /// Cut off at the top, right, bottom, left, as a share.
    pub cut: [f32; 4],
    /// Every quarter shows only from here to there (degrees); then: hides what sticks out, has a layer of its own.
    pub arc: [f32; 4],
    /// A line around it, outside: its colour, then how thick and how far away.
    pub line: [f32; 4],
    pub line_at: [f32; 4],
}
pub enum Inside {
    Boxes,
    Text(Box<Text>),
    /// A drawing: which one, and the size it wants to have.
    Picture { key: String, size: (f32, f32) },
    /// A drawing made by the script, with its size in points of its own.
    Canvas(u32),
    /// A window into another world: what comes after it is drawn later.
    Hole,
}
pub struct Node {
    place: NodeId,
    style: String,
    pub kids: Vec<u32>,
    pub paint: Paint,
    pub inside: Inside,
    pub scroll: (f32, f32),
}
pub struct Ui {
    tree: TaffyTree<u32>,
    pub nodes: HashMap<u32, Node>,
    styles: HashMap<String, taffy::Style>,
    fonts: std::sync::Arc<Fonts>,
    pub atlas: Atlas,
    pub quads: Vec<Quad>,
    /// Where each part starts: a part ends at a window into another world.
    pub parts: Vec<u32>,
    /// Those windows, one between every two parts.
    pub holes: Vec<u32>,
    pub size: (f32, f32),
    pub scale: f32,
}
/// The first box holds everything.
pub const ROOT: u32 = 1;

impl Ui {
    pub fn new() -> Self {
        let mut me = Self {
            tree: TaffyTree::new(),
            nodes: HashMap::new(),
            styles: HashMap::new(),
            fonts: Fonts::new().into(),
            atlas: Atlas::default(),
            quads: vec![],
            parts: vec![0],
            holes: vec![],
            size: (0.0, 0.0),
            scale: 1.0,
        };
        me.tree.disable_rounding();
        me.make(ROOT);
        me
    }
    /// The usual letters are drawn while the game is still being read.
    pub fn ahead(&mut self) {
        self.atlas.ahead = self.fonts.ahead();
    }
    pub fn make(&mut self, id: u32) {
        let place = self.tree.new_leaf_with_context(Default::default(), id).expect("a new box");
        let paint = Paint { matrix: [1.0, 0.0, 0.0, 1.0], pivot: [0.5, 0.5, 1.0, 0.0], state: [1.0; 4], ..Default::default() };
        self.nodes.insert(id, Node { place, style: String::new(), kids: vec![], paint, inside: Inside::Boxes, scroll: (0.0, 0.0) });
    }
    pub fn forget(&mut self, id: u32) {
        if let Some(n) = self.nodes.remove(&id) {
            let _ = self.tree.remove(n.place);
        }
    }
    pub fn kids(&mut self, id: u32, kids: &[u32]) {
        let places: Vec<NodeId> = kids.iter().filter_map(|k| Some(self.nodes.get(k)?.place)).collect();
        let Some(n) = self.nodes.get_mut(&id) else { return };
        n.kids = kids.to_vec();
        let _ = self.tree.set_children(n.place, &places);
    }
    /// `style` = "name:value;name:value". The same words are only read once.
    pub fn style(&mut self, id: u32, style: &str) -> Result<(), String> {
        let Some(n) = self.nodes.get_mut(&id) else { return Ok(()) };
        if n.style == style {
            return Ok(());
        }
        n.style = style.into();
        let mut wrong = String::new();
        let made = self.styles.entry(style.into()).or_insert_with(|| place::read(style, &mut wrong)).clone();
        self.tree.set_style(n.place, made).map_err(|e| e.to_string())?;
        if wrong.is_empty() { Ok(()) } else { Err(wrong) }
    }
    pub fn inside(&mut self, id: u32, what: Inside) {
        if let Some(n) = self.nodes.get_mut(&id) {
            n.inside = what;
            let _ = self.tree.mark_dirty(n.place);
        }
    }
    /// Finds the place of every box, when something changed.
    pub fn arrange(&mut self, w: f32, h: f32, scale: f32) {
        let root = self.nodes[&ROOT].place;
        if self.size == (w, h) && !self.tree.dirty(root).unwrap_or(true) {
            self.scale = scale;
            return;
        }
        (self.size, self.scale) = ((w, h), scale);
        let (nodes, fonts) = (&self.nodes, &self.fonts);
        let space = Size { width: AvailableSpace::Definite(w), height: AvailableSpace::Definite(h) };
        let _ = self.tree.compute_layout_with_measure(root, space, |inputs, _, id, style| {
            taffy::compute_leaf_layout(inputs, style, |_, _| 0.0, |known, room| {
                let want = match id.and_then(|i| nodes.get(i)).map(|n| &n.inside) {
                    Some(Inside::Text(t)) => {
                        let width = known.width.or(match room.width {
                            AvailableSpace::Definite(w) => Some(w),
                            AvailableSpace::MinContent => Some(0.0),
                            AvailableSpace::MaxContent => None,
                        });
                        t.measure(fonts, width)
                    }
                    Some(Inside::Picture { size, .. }) => *size,
                    _ => (0.0, 0.0),
                };
                Size { width: known.width.unwrap_or(want.0), height: known.height.unwrap_or(want.1) }
            })
        });
    }
    /// Where it is on the screen without turns and pushes, how large, and how much there is to scroll.
    pub fn rect(&self, id: u32) -> [f32; 6] {
        let Some(l) = self.nodes.get(&id).and_then(|n| self.tree.layout(n.place).ok()) else { return [0.0; 6] };
        let (mut x, mut y) = (l.location.x, l.location.y);
        let mut at = self.nodes[&id].place;
        while let Some(up) = self.tree.parent(at) {
            if let Ok(p) = self.tree.layout(up) {
                let s = self.tree.get_node_context(up).and_then(|i| self.nodes.get(i)).map_or((0.0, 0.0), |n| n.scroll);
                (x, y) = (x + p.location.x - s.0, y + p.location.y - s.1);
            }
            at = up;
        }
        [x, y, l.size.width, l.size.height, l.scroll_width(), l.scroll_height()]
    }
}
