//! What the script can do with the menus: `engine.ui`. The other side is game/native/page/.
use crate::gpu::Gpu;
use crate::script::bytes_of;
use crate::ui::{
    Inside, Paint, Ui,
    canvas::Canvases,
    quads::Press,
    text::{Ink, Text},
};
use rquickjs::{Ctx, Function, Object, Result, TypedArray};
use std::{cell::RefCell, rc::Rc};

pub struct Menus {
    pub ui: Ui,
    press: Press,
    canvases: Canvases,
}
impl Menus {
    pub fn new(gpu: &Gpu) -> Self {
        Self { ui: Ui::new(), press: Press::new(gpu), canvases: Canvases::default() }
    }
    pub fn load(&mut self, gpu: &Gpu) {
        self.press.load(gpu, &mut self.ui);
    }
    pub fn both(&self) -> (&Press, &Ui) {
        (&self.press, &self.ui)
    }
}
type Shared = Rc<RefCell<Menus>>;
fn floats(a: &TypedArray<'_, f32>) -> Vec<f32> {
    bytemuck::pod_collect_to_vec(unsafe { a.as_bytes() }.unwrap_or(&[]))
}

pub fn door<'js>(ctx: &Ctx<'js>, e: &Object<'js>, menus: &Shared) -> Result<()> {
    let ui = Object::new(ctx.clone())?;
    tree(ctx, &ui, menus)?;
    contents(ctx, &ui, menus)?;
    picture(ctx, &ui, menus)?;
    e.set("ui", ui)
}
fn tree<'js>(ctx: &Ctx<'js>, ui: &Object<'js>, menus: &Shared) -> Result<()> {
    let m = menus.clone();
    ui.set("make", Function::new(ctx.clone(), move |id: u32| m.borrow_mut().ui.make(id))?)?;
    let m = menus.clone();
    ui.set("forget", Function::new(ctx.clone(), move |id: u32| m.borrow_mut().ui.forget(id))?)?;
    let m = menus.clone();
    ui.set("kids", Function::new(ctx.clone(), move |id: u32, kids: Vec<u32>| m.borrow_mut().ui.kids(id, &kids))?)?;
    // says what it could not read, or nothing
    let m = menus.clone();
    ui.set("style", Function::new(ctx.clone(), move |id: u32, s: String| m.borrow_mut().ui.style(id, &s).err())?)?;
    let m = menus.clone();
    let paint = move |id: u32, all: TypedArray<f32>| {
        if let (Some(n), Ok(p)) = (m.borrow_mut().ui.nodes.get_mut(&id), bytemuck::try_from_bytes::<Paint>(bytemuck::cast_slice(&floats(&all)))) {
            n.paint = *p;
        }
    };
    ui.set("paint", Function::new(ctx.clone(), paint)?)?;
    let m = menus.clone();
    let scroll = move |id: u32, x: f32, y: f32| {
        if let Some(n) = m.borrow_mut().ui.nodes.get_mut(&id) {
            n.scroll = (x, y);
        }
    };
    ui.set("scroll", Function::new(ctx.clone(), scroll)?)
}
fn contents<'js>(ctx: &Ctx<'js>, ui: &Object<'js>, menus: &Shared) -> Result<()> {
    let m = menus.clone();
    // how = height of a line, side, breaks, even, dots, shade (colour, x, y)
    let text = move |id: u32, words: Vec<String>, inks: TypedArray<f32>, how: TypedArray<f32>| {
        let (h, inks) = (floats(&how), floats(&inks));
        let runs = words.into_iter().zip(inks.chunks_exact(size_of::<Ink>() / 4).map(|c| *bytemuck::from_bytes(bytemuck::cast_slice(c)))).collect();
        let t = Text {
            runs,
            height: h[0],
            align: h[1] as u32,
            wraps: h[2] > 0.0,
            even: h[3] > 0.0,
            dots: h[4] > 0.0,
            shade: [h[5], h[6], h[7], h[8]],
            shade_at: (h[9], h[10]),
        };
        m.borrow_mut().ui.inside(id, Inside::Text(Box::new(t)));
    };
    ui.set("text", Function::new(ctx.clone(), text)?)?;
    let m = menus.clone();
    let picture = move |id: u32, key: String, w: f32, h: f32| m.borrow_mut().ui.inside(id, Inside::Picture { key, size: (w, h) });
    ui.set("picture", Function::new(ctx.clone(), picture)?)?;
    let m = menus.clone();
    ui.set("canvas", Function::new(ctx.clone(), move |id: u32, which: u32| m.borrow_mut().ui.inside(id, Inside::Canvas(which)))?)?;
    let m = menus.clone();
    ui.set("hole", Function::new(ctx.clone(), move |id: u32| m.borrow_mut().ui.inside(id, Inside::Hole))?)?;
    let m = menus.clone();
    ui.set("boxes", Function::new(ctx.clone(), move |id: u32| m.borrow_mut().ui.inside(id, Inside::Boxes))?)?;
    let m = menus.clone();
    let draw = move |id: u32, w: u32, h: u32, shown: bool, orders: TypedArray<f32>| {
        let mut m = m.borrow_mut();
        let Menus { canvases, ui, .. } = &mut *m;
        canvases.draw(id, w, h, &floats(&orders));
        if let Some(map) = canvases.get(id).filter(|_| shown) {
            ui.atlas.canvas(id, map);
        }
    };
    ui.set("sketch", Function::new(ctx.clone(), draw)?)?;
    let m = menus.clone();
    let points = move |id: u32, w: u32, h: u32, data: TypedArray<u8>| m.borrow_mut().canvases.points(id, w, h, bytes_of(&data));
    ui.set("points", Function::new(ctx.clone(), points)?)?;
    let m = menus.clone();
    ui.set("wipe", Function::new(ctx.clone(), move |id: u32| m.borrow_mut().canvases.forget(id))?)
}
fn picture<'js>(ctx: &Ctx<'js>, ui: &Object<'js>, menus: &Shared) -> Result<()> {
    let m = menus.clone();
    ui.set("arrange", Function::new(ctx.clone(), move |w: f32, h: f32, scale: f32| m.borrow_mut().ui.arrange(w, h, scale))?)?;
    // the windows into other worlds, from the back to the front
    let m = menus.clone();
    let build = move || {
        let mut m = m.borrow_mut();
        let Menus { canvases, ui, .. } = &mut *m;
        ui.build();
        if ui.atlas.full {
            // what is seen now fits easily; what was there from before goes
            for id in ui.atlas.clear() {
                if let Some(map) = canvases.get(id) {
                    ui.atlas.canvas(id, map);
                }
            }
            ui.build();
        }
        ui.holes.clone()
    };
    ui.set("build", Function::new(ctx.clone(), build)?)?;
    let m = menus.clone();
    ui.set("rect", Function::new(ctx.clone(), move |id: u32| m.borrow().ui.rect(id).to_vec())?)?;
    let m = menus.clone();
    ui.set("hit", Function::new(ctx.clone(), move |x: f32, y: f32| m.borrow().ui.hit(x, y))?)
}
