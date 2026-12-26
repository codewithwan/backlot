//! The window: hands its size, its time and everything typed or touched to the script.
use crate::about::about;
use crate::dev::{self, Watch};
use crate::files::Files;
use crate::gpu::{Gpu, Target};
use crate::menus::Menus;
use crate::screen::{Pace, Shared};
use crate::script::{Input, Script, Start};
use crate::seal::Code;
use crate::sound::Sound;
use crate::splash::Splash;
use std::{cell::RefCell, rc::Rc, sync::Arc, time::Instant};
use winit::{
    application::ApplicationHandler,
    dpi::LogicalSize,
    event::WindowEvent,
    event_loop::{ActiveEventLoop, ControlFlow, EventLoop},
    window::{Fullscreen, Window, WindowId},
};

/// Pictures a second for a window that nobody can see.
const UNSEEN: f64 = 10.0;

pub struct Running {
    pub window: Arc<Window>,
    pub gpu: Rc<RefCell<Gpu>>,
    pub script: Script,
    pub last: Instant,
    pub mouse: (f64, f64),
    pub seen: bool,
    pub screen: Shared,
    pub files: Rc<Files>,
    pub pace: Pace,
    /// How many pictures there have been.
    pub n: u32,
}
/// Before the first picture: the splash moves on a thread of its own while the script makes everything ready, bit by bit.
struct Loading {
    window: Arc<Window>,
    gpu: Rc<RefCell<Gpu>>,
    splash: Splash,
    screen: Shared,
    script: Option<Script>,
    seen: bool,
    /// How much is ready, 0 to 1.
    ready: f32,
}
pub type Read = Box<dyn Fn() -> Result<Code, String>>;
pub struct App {
    code: Read,
    files: Rc<Files>,
    /// More script, for a test.
    test: Option<String>,
    /// Only while we work on it.
    watch: Option<Watch>,
    loading: Option<Loading>,
    on: Option<Running>,
    failed: Option<String>,
}

pub fn run(files: Files, code: Read, test: Option<String>, watch: Option<Watch>) -> Result<(), String> {
    let mut events = EventLoop::builder();
    #[cfg(target_os = "macos")]
    if watch.is_some() {
        use winit::platform::macos::EventLoopBuilderExtMacOS;
        // whoever is typing somewhere else goes on typing there
        events.with_activate_ignoring_other_apps(false);
    }
    let events = events.build().map_err(|e| e.to_string())?;
    events.set_control_flow(ControlFlow::Poll);
    let mut app = App { code, files: files.into(), test, watch, loading: None, on: None, failed: None };
    events.run_app(&mut app).map_err(|e| e.to_string())?;
    app.failed.map_or(Ok(()), Err)
}

impl App {
    fn open(&mut self, events: &ActiveEventLoop) -> Result<(), String> {
        let look = Window::default_attributes()
            .with_title(if self.watch.is_some() { format!("{} Dev", about().name) } else { about().name.clone() })
            .with_active(self.watch.is_none())
            .with_inner_size(LogicalSize::new(1280.0, 800.0))
            .with_min_inner_size(LogicalSize::new(640.0, 360.0));
        #[cfg(target_os = "linux")]
        let look = {
            // the name the desktop knows us by, see build/forms/app.desktop
            use winit::platform::{wayland::WindowAttributesExtWayland, x11::WindowAttributesExtX11};
            let look = WindowAttributesExtX11::with_name(look, &about().short, &about().short);
            WindowAttributesExtWayland::with_name(look, &about().short, &about().short)
        };
        let window = Arc::new(events.create_window(look).map_err(|e| e.to_string())?);
        let mut gpu = Gpu::new(Target::Window(window.clone()))?;
        // something calm for the moment before the splash
        let none = Menus::new(&gpu);
        gpu.draw(&[], &[], about().back, none.both());
        let splash = Splash::start(&mut gpu, &self.files);
        self.loading = Some(Loading { window, gpu: Rc::new(RefCell::new(gpu)), splash, screen: Rc::default(), script: None, seen: true, ready: 0.0 });
        Ok(())
    }
    /// One more bit, and at the end the game itself.
    fn load(&mut self) -> Result<(), String> {
        let Some(l) = &mut self.loading else { return Ok(()) };
        let Some(script) = &l.script else {
            let start = Start { dev: self.watch.is_some(), ..Default::default() };
            let script = Script::new(l.gpu.clone(), self.files.clone(), Sound::new(true), &l.screen, (self.code)()?, &start)?;
            if let Some(t) = &self.test {
                script.eval(t)?;
            }
            l.script = Some(script);
            return Ok(());
        };
        if l.ready < 1.0 {
            let (size, scale) = (l.window.inner_size(), l.window.scale_factor());
            l.ready = script.load(size.width as f64 / scale, size.height as f64 / scale, scale)?;
            l.splash.done(l.ready);
        } else if !l.splash.full() {
            std::thread::sleep(std::time::Duration::from_millis(4));
        } else {
            let mut l = self.loading.take().expect("just looked at");
            l.splash.finish(&mut l.gpu.borrow_mut())?;
            l.gpu.borrow_mut().veil = Some(l.splash);
            let (window, gpu, screen, script, seen) = (l.window, l.gpu, l.screen, l.script.expect("loaded"), l.seen);
            if !seen {
                script.input(&Input::Seen(false))?;
            }
            self.on = Some(Running { window, gpu, script, last: Instant::now(), mouse: (0.0, 0.0), seen, screen, files: self.files.clone(), pace: Pace::default(), n: 0 });
        }
        Ok(())
    }
    /// Whatever goes wrong is said once, and the window closes.
    fn check(&mut self, events: &ActiveEventLoop, r: Result<(), String>) {
        if let Err(e) = r {
            if let (Some(on), Some(w)) = (&self.on, &mut self.watch) {
                return w.broke(on, &e);
            }
            // whatever broke, the game so far is kept
            if let (Some(on), None) = (&self.on, &self.failed) {
                let _ = on.script.keep();
            }
            self.failed.get_or_insert(e);
            events.exit();
        }
    }
}
impl Running {
    pub fn draw(&mut self) -> Result<(), String> {
        if let Some(why) = crate::tell::lost() {
            return Err(why);
        }
        self.wishes();
        let secs = self.last.elapsed().as_secs_f64();
        self.last = Instant::now();
        let secs = self.pace.even(secs, self.rate());
        let (size, scale) = (self.window.inner_size(), self.window.scale_factor());
        if size.width == 0 || size.height == 0 {
            return Ok(());
        }
        // only a test has something to say here
        self.script.test(self.n)?;
        self.n += 1;
        self.script.frame(secs, size.width as f64 / scale, size.height as f64 / scale, scale)?;
        self.script.photos(&self.gpu, &self.screen, &self.files);
        let (g, mut s) = (self.gpu.borrow(), self.screen.borrow_mut());
        (s.wait, s.card) = (g.wait, g.card());
        Ok(())
    }
    /// Pictures a second there can be now, 0 = nobody holds them back.
    fn rate(&self) -> f64 {
        let s = self.screen.borrow();
        if s.sync == Some(false) { s.limit } else if s.limit > 0.0 { s.limit.min(s.hz) } else { s.hz }
    }
    /// What the script asked of the window since the last picture.
    fn wishes(&mut self) {
        let mut s = self.screen.borrow_mut();
        if let Some(on) = s.turn_full.take() {
            self.window.set_fullscreen(on.then_some(Fullscreen::Borderless(None)));
        }
        if let Some((w, h)) = s.size.take() {
            let _ = self.window.request_inner_size(LogicalSize::new(w, h));
        }
        if self.n % 120 == 0 {
            // the window may be on another screen by now
            s.hz = self.window.current_monitor().and_then(|m| m.refresh_rate_millihertz()).map_or(0.0, |m| m as f64 / 1000.0);
            s.full = self.window.fullscreen().is_some();
        }
        let sync = s.sync.unwrap_or(true);
        drop(s);
        if sync != (self.gpu.borrow().config.present_mode == wgpu::PresentMode::Fifo) {
            self.gpu.borrow_mut().sync(sync);
        }
    }
}
impl ApplicationHandler for App {
    fn resumed(&mut self, events: &ActiveEventLoop) {
        if self.on.is_none() && self.loading.is_none() {
            let r = self.open(events);
            self.check(events, r);
        }
    }
    fn window_event(&mut self, events: &ActiveEventLoop, _: WindowId, e: WindowEvent) {
        let closes = matches!(e, WindowEvent::CloseRequested);
        if let Some(l) = &mut self.loading {
            match e {
                WindowEvent::CloseRequested => crate::tell::leave(0),
                WindowEvent::Resized(s) => {
                    l.splash.resize(s.width, s.height);
                    l.gpu.borrow_mut().resize(s.width, s.height);
                }
                WindowEvent::Occluded(away) => l.seen = !away,
                WindowEvent::KeyboardInput { .. } | WindowEvent::MouseInput { .. } | WindowEvent::Touch(_) => l.splash.hurry(),
                _ => {}
            }
            return;
        }
        let Some(on) = &mut self.on else { return };
        let r = if closes { Ok(()) } else { on.on(e) };
        if r.is_ok() && (closes || *on.script.quit.borrow()) {
            let _ = on.script.keep();
            on.window.set_visible(false);
            // what has to be kept is on the disk before we go
            on.gpu.borrow().developed();
            self.files.settle();
            crate::tell::leave(0);
        }
        self.check(events, r);
    }
    /// Also when it was ended from the menu of the Mac, which closes no window first.
    fn exiting(&mut self, _: &ActiveEventLoop) {
        if let (Some(on), None) = (&self.on, &self.failed) {
            let _ = on.script.keep();
            on.gpu.borrow().developed();
        }
        self.files.settle();
    }
    fn about_to_wait(&mut self, events: &ActiveEventLoop) {
        if self.loading.is_some() {
            let r = self.load();
            return self.check(events, r);
        }
        let Some(on) = &mut self.on else { return };
        if let Some(w) = &mut self.watch
            && w.look(on, &self.files, &self.code)
        {
            return events.set_control_flow(ControlFlow::WaitUntil(Instant::now() + dev::OFTEN));
        }
        // put away: the computer may rest
        events.set_control_flow(if on.seen { ControlFlow::Poll } else { ControlFlow::Wait });
        if on.seen {
            // a window that takes no pictures holds nothing back either, so then we do it ourselves
            let limit = if on.gpu.borrow().unseen { UNSEEN } else { on.screen.borrow().limit };
            match on.pace.due(limit) {
                Some(t) => events.set_control_flow(ControlFlow::WaitUntil(t)),
                None => on.window.request_redraw(),
            }
        }
    }
}
