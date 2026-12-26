//! The game is script. This is the only door between it and the engine: everything it can do is a function of `engine`.
use crate::files::Files;
use crate::menus::Menus;
use crate::seal::Code;
use crate::screen;
use crate::sound::Sound;
use crate::gpu::{
    Gpu,
    pipeline::{Blend, Lane, Look},
};
use rquickjs::{CatchResultExt, Context, Ctx, Exception, Function, Object, Result, Runtime, TypedArray, Value, prelude::Rest};
use std::{
    cell::{Cell, RefCell},
    hash::{Hash, Hasher},
    rc::Rc,
    time::Instant,
};

/// What the last picture was made of, kept to make a file of it.
#[derive(Default)]
pub struct Last {
    pub orders: Vec<u32>,
    pub back: [f64; 3],
}
pub struct Script {
    _runtime: Runtime,
    context: Context,
    pub menus: Rc<RefCell<Menus>>,
    pub last: Rc<RefCell<Last>>,
    pub quit: Rc<RefCell<bool>>,
    /// Milliseconds, for a test: then time goes on only with the pictures, and a slow computer sees the same as a fast one.
    pub time: Rc<Cell<Option<f64>>>,
    /// Promises that broke and that nobody has asked about yet, with why.
    broken: Rc<RefCell<Vec<(u64, String)>>>,
}
fn hash(v: &Value) -> u64 {
    let mut h = std::hash::DefaultHasher::new();
    v.hash(&mut h);
    h.finish()
}
/// What a script is told before it begins.
#[derive(Default)]
pub struct Start {
    /// We are working on it: things that players do not get are there.
    pub dev: bool,
    /// What the script before this one handed over, see `carry`.
    pub carried: String,
    /// A picture for a test: luck and the day are the same every time, on every computer.
    pub still: bool,
}
const STILL: &str = "{ let luck = 7; Math.random = () => (luck = (luck * 16807) % 2147483647) / 2147483647; Date.now = () => 1767225600000 }";
/// What happened at the window since the last picture.
pub enum Input {
    Key { code: String, down: bool, repeat: bool },
    Text(String),
    /// 0 = down, 1 = moves, 2 = up; which finger or button, and where in points.
    Point { kind: u32, id: u64, touch: bool, x: f64, y: f64 },
    Wheel(f64),
    Focus(bool),
    /// False = put away or covered: nobody sees or hears it.
    Seen(bool),
}

pub fn bytes_of<'a>(a: &'a TypedArray<'_, u8>) -> &'a [u8] {
    // the script stands still while one of our functions runs, so nobody changes these
    unsafe { a.as_bytes() }.unwrap_or(&[])
}
fn numbers(a: &TypedArray<'_, u32>) -> Vec<u32> {
    let raw = unsafe { a.as_bytes() }.unwrap_or(&[]);
    bytemuck::pod_collect_to_vec(raw)
}
/// [stride, per copy, how many parts, (place, start, size) ...] for every lane.
fn lanes(q: &[u32]) -> Vec<Lane> {
    let (mut out, mut i) = (vec![], 0);
    while i + 2 < q.len() {
        let n = q[i + 2] as usize;
        let parts = q[i + 3..i + 3 + n * 3].chunks(3).map(|p| (p[0], p[1] as u64, p[2])).collect();
        out.push(Lane { stride: q[i] as u64, per_copy: q[i + 1] == 1, parts });
        i += 3 + n * 3;
    }
    out
}

impl Script {
    pub fn new(gpu: Rc<RefCell<Gpu>>, files: Rc<Files>, sound: Sound, screen: &screen::Shared, code: Code, start: &Start) -> std::result::Result<Self, String> {
        let runtime = Runtime::new().map_err(|e| e.to_string())?;
        runtime.set_max_stack_size(8 << 20);
        // cleaning up less often: a picture should never wait for it
        runtime.set_gc_threshold(64 << 20);
        // a script that runs wild ends with a message, and does not take the whole computer with it
        runtime.set_memory_limit(1 << 30);
        let context = Context::full(&runtime).map_err(|e| e.to_string())?;
        let menus = Rc::new(RefCell::new(Menus::new(&gpu.borrow())));
        menus.borrow_mut().ui.ahead();
        let me = Self { _runtime: runtime, context, menus: menus.clone(), last: Rc::default(), quit: Rc::default(), time: Rc::default(), broken: Rc::default() };
        let broken = me.broken.clone();
        me._runtime.set_host_promise_rejection_tracker(Some(Box::new(move |_, promise, why, asked| {
            let id = hash(&promise);
            let mut all = broken.borrow_mut();
            all.retain(|b| b.0 != id);
            if !asked {
                let part = |k: &str| why.as_object().and_then(|o| o.get::<_, String>(k).ok());
                let words = part("message").or_else(|| why.as_string().and_then(|s| s.to_string().ok())).unwrap_or_else(|| "no reason given".into());
                all.push((id, format!("{words}\n{}", part("stack").unwrap_or_default())));
            }
        })));
        let sound = Rc::new(sound);
        me.run(|ctx| {
            let e = Object::new(ctx.clone())?;
            me.basics(&ctx, &e, &gpu)?;
            Self::drawing(&ctx, &e, &gpu, &me.last, &menus)?;
            crate::menus::door(&ctx, &e, &menus)?;
            Self::disk(&ctx, &e, &files)?;
            crate::sound::door(&ctx, &e, &files, &sound)?;
            screen::door(&ctx, &e, screen, &files)?;
            crate::net::door(&ctx, &e)?;
            e.set("dev", start.dev)?;
            e.set("carried", start.carried.as_str())?;
            ctx.globals().set("engine", e)?;
            if start.still {
                ctx.eval::<(), _>(STILL)?;
            }
            code.run(&ctx)
        })?;
        Ok(me)
    }
    fn run<R>(&self, f: impl for<'js> FnOnce(Ctx<'js>) -> Result<R>) -> std::result::Result<R, String> {
        self.context.with(|ctx| f(ctx.clone()).catch(&ctx).map_err(|e| e.to_string()))
    }
    fn basics<'js>(&self, ctx: &Ctx<'js>, e: &Object<'js>, gpu: &Rc<RefCell<Gpu>>) -> Result<()> {
        let (start, time) = (Instant::now(), self.time.clone());
        e.set("now", Function::new(ctx.clone(), move || time.get().unwrap_or_else(|| start.elapsed().as_secs_f64() * 1000.0))?)?;
        // the clock on the wall, also while a test has a time of its own: to measure how long something takes
        e.set("wall", Function::new(ctx.clone(), move || start.elapsed().as_secs_f64() * 1000.0)?)?;
        e.set("log", Function::new(ctx.clone(), |a: Rest<String>| crate::tell::say(&a.0.join(" ")))?)?;
        e.set("warn", Function::new(ctx.clone(), |a: Rest<String>| crate::tell::note(&a.0.join(" ")))?)?;
        e.set("tale", Function::new(ctx.clone(), |t: String| crate::tell::tale(t))?)?;
        e.set("card", gpu.borrow().name.clone())?;
        e.set("system", std::env::consts::OS)?;
        e.set("language", sys_locale::get_locale().unwrap_or_else(|| "en".into()))?;
        e.set("tidy", Function::new(ctx.clone(), |ctx: Ctx| ctx.run_gc())?)?;
        let quit = self.quit.clone();
        e.set("quit", Function::new(ctx.clone(), move || *quit.borrow_mut() = true)?)
    }
    fn drawing<'js>(ctx: &Ctx<'js>, e: &Object<'js>, gpu: &Rc<RefCell<Gpu>>, last: &Rc<RefCell<Last>>, menus: &Rc<RefCell<Menus>>) -> Result<()> {
        let g = gpu.clone();
        let pipeline = move |ctx: Ctx, id: u32, vertex: String, fragment: String, rows: TypedArray<u32>, state: TypedArray<u32>| {
            let s = numbers(&state);
            let look = Look {
                vertex: &vertex,
                fragment: &fragment,
                lanes: lanes(&numbers(&rows)),
                blend: [Blend::None, Blend::Over, Blend::Add][s[0].min(2) as usize],
                depth_test: s[1] == 1,
                depth_write: s[2] == 1,
                side: s[3],
                flipped: s[4] == 1,
                exact: s[5] == 1,
                more: s[6] == 1,
                form: s[7],
            };
            g.borrow_mut().pipeline(id, &look).map_err(|e| Exception::throw_message(&ctx, &e))
        };
        e.set("pipeline", Function::new(ctx.clone(), pipeline)?)?;
        let g = gpu.clone();
        e.set("buffer", Function::new(ctx.clone(), move |id: u32, data: TypedArray<u8>| g.borrow_mut().buffer(id, bytes_of(&data)))?)?;
        let g = gpu.clone();
        e.set("forget", Function::new(ctx.clone(), move |id: u32| drop(g.borrow_mut().buffers.remove(&id)))?)?;
        let g = gpu.clone();
        let texture = move |id: u32, w: u32, h: u32, levels: Vec<TypedArray<u8>>, sharp: bool| {
            g.borrow_mut().texture(id, w, h, &levels.iter().map(bytes_of).collect::<Vec<_>>(), sharp)
        };
        e.set("texture", Function::new(ctx.clone(), texture)?)?;
        let (g, last, menus) = (gpu.clone(), last.clone(), menus.clone());
        let draw = move |orders: TypedArray<u32>, values: TypedArray<u8>, r: f64, green: f64, b: f64| {
            let mut l = last.borrow_mut();
            l.orders = numbers(&orders);
            l.back = [r, green, b];
            let (mut g, mut m) = (g.borrow_mut(), menus.borrow_mut());
            m.load(&g);
            g.draw(&l.orders, bytes_of(&values), l.back, m.both());
        };
        e.set("draw", Function::new(ctx.clone(), draw)?)
    }
    fn disk<'js>(ctx: &Ctx<'js>, e: &Object<'js>, files: &Rc<Files>) -> Result<()> {
        let f = files.clone();
        e.set("asset", Function::new(ctx.clone(), move |path: String| f.asset(&path).and_then(|b| String::from_utf8(b).ok()))?)?;
        let f = files.clone();
        let bytes = move |ctx: Ctx<'js>, path: String| f.asset(&path).map(|b| TypedArray::<u8>::new(ctx, b)).transpose();
        e.set("bytes", Function::new(ctx.clone(), bytes)?)?;
        e.set("picture", Function::new(ctx.clone(), |ctx: Ctx<'js>, png: TypedArray<'js, u8>| crate::pictures::read(&ctx, bytes_of(&png)))?)?;
        let f = files.clone();
        e.set("shapes", Function::new(ctx.clone(), move |path: String| f.asset(&path).and_then(|b| crate::shapes::read(&b)))?)?;
        let f = files.clone();
        e.set("read", Function::new(ctx.clone(), move |name: String| f.read(&name))?)?;
        let f = files.clone();
        let write = move |ctx: Ctx, name: String, text: String| f.write(&name, &text).map_err(|e| Exception::throw_message(&ctx, &e));
        e.set("write", Function::new(ctx.clone(), write)?)
    }
    /// The next bit of what has to be ready before the first picture. Gives back how much is, 0 to 1.
    pub fn load(&self, w: f64, h: f64, scale: f64) -> std::result::Result<f32, String> {
        let k = self.run(|ctx| ctx.globals().get::<_, Option<Function>>("load")?.map_or(Ok(1.0), |f| f.call((w, h, scale))))?;
        self.settle()?;
        Ok(k)
    }
    /// Pictures somebody asked to keep of what was just drawn.
    pub fn photos(&self, gpu: &RefCell<Gpu>, screen: &screen::Shared, files: &Files) {
        for name in std::mem::take(&mut screen.borrow_mut().photos) {
            let Some(to) = files.photo(&name, "") else { continue };
            let last = self.last.borrow();
            match gpu.borrow_mut().shot(&last.orders, last.back, self.menus.borrow().both(), &to) {
                Ok(_) => crate::tell::say(&format!("photo: {}", to.display())),
                Err(e) => crate::tell::note(&format!("no photo: {e}")),
            }
        }
    }
    /// One picture: the script moves the world on and draws it.
    pub fn frame(&self, secs: f64, w: f64, h: f64, scale: f64) -> std::result::Result<(), String> {
        self.run(|ctx| ctx.globals().get::<_, Function>("frame")?.call::<_, ()>((secs, w, h, scale)))?;
        self.settle()
    }
    pub fn eval(&self, code: &str) -> std::result::Result<(), String> {
        self.run(|ctx| ctx.eval::<(), _>(code))
    }
    pub fn test(&self, n: u32) -> std::result::Result<(), String> {
        self.run(|ctx| ctx.globals().get::<_, Option<Function>>("test")?.map_or(Ok(()), |f| f.call::<_, ()>((n,))))?;
        self.settle()
    }
    /// Whatever waited for something goes on before the next picture.
    fn settle(&self) -> std::result::Result<(), String> {
        self.context.with(|ctx| ctx.drain_jobs().map_err(|e| format!("something that was waiting went wrong: {e}")))?;
        // nobody caught these: said out loud, as a browser does
        for (_, why) in self.broken.borrow_mut().drain(..) {
            crate::tell::note(&format!("nobody caught this: {}", why.trim_end()));
        }
        Ok(())
    }
    /// Where the player is, for the next script when we changed something.
    pub fn carry(&self) -> String {
        self.run(|ctx| ctx.globals().get::<_, Option<Function>>("carry")?.map_or(Ok(String::new()), |f| f.call(()))).unwrap_or_default()
    }
    /// The game writes down how far it is. It does that whenever nobody can see it any more.
    pub fn keep(&self) -> std::result::Result<(), String> {
        self.input(&Input::Seen(false))
    }
    pub fn input(&self, i: &Input) -> std::result::Result<(), String> {
        self.run(|ctx| {
            let f = ctx.globals().get::<_, Function>("input")?;
            match i {
                Input::Key { code, down, repeat } => f.call::<_, ()>(("key", code.as_str(), *down, *repeat)),
                Input::Text(t) => f.call::<_, ()>(("text", t.as_str())),
                Input::Point { kind, id, touch, x, y } => f.call::<_, ()>(("point", *kind, *id as f64, *touch, *x, *y)),
                Input::Wheel(by) => f.call::<_, ()>(("wheel", *by)),
                Input::Focus(on) => f.call::<_, ()>(("focus", *on)),
                Input::Seen(on) => f.call::<_, ()>(("seen", *on)),
            }
        })?;
        self.settle()
    }
}
