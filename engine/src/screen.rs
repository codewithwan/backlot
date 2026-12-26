//! What the player wants of the window, and how the pictures are spread over time.
use crate::files::Files;
use rquickjs::{Ctx, Function, Object, Result, TypedArray, prelude::Opt};
use std::{
    cell::RefCell,
    rc::Rc,
    time::{Duration, Instant},
};

/// A picture somebody asked for: its name, how wide it may be (0 = as it is), and whether the menus stay out of it.
pub struct Photo {
    pub name: String,
    pub most: u32,
    pub bare: bool,
    /// How much of the middle is kept, 1 = all of it.
    pub part: f64,
}
/// Written by the script, read by the window once a picture.
#[derive(Default)]
pub struct Screen {
    pub full: bool,
    /// Asked for since the last picture.
    pub turn_full: Option<bool>,
    pub size: Option<(f64, f64)>,
    pub sync: Option<bool>,
    /// Most pictures a second. 0 = as many as the screen shows.
    pub limit: f64,
    /// Pictures the screen can show a second.
    pub hz: f64,
    /// Milliseconds the last picture waited for the screen, and the card worked on one.
    pub wait: f64,
    pub card: f64,
    /// Pictures to keep: made as soon as the next one is drawn.
    pub photos: Vec<Photo>,
}
pub type Shared = Rc<RefCell<Screen>>;

pub fn door<'js>(ctx: &Ctx<'js>, e: &Object<'js>, screen: &Shared, files: &Rc<Files>) -> Result<()> {
    let o = Object::new(ctx.clone())?;
    let s = screen.clone();
    let full = move |on: Opt<bool>| {
        let mut s = s.borrow_mut();
        if let Some(on) = on.0 {
            (s.full, s.turn_full) = (on, Some(on));
        }
        s.full
    };
    o.set("full", Function::new(ctx.clone(), full)?)?;
    let s = screen.clone();
    o.set("size", Function::new(ctx.clone(), move |w: f64, h: f64| s.borrow_mut().size = Some((w, h)))?)?;
    let s = screen.clone();
    o.set("sync", Function::new(ctx.clone(), move |on: bool| s.borrow_mut().sync = Some(on))?)?;
    let s = screen.clone();
    o.set("limit", Function::new(ctx.clone(), move |n: f64| s.borrow_mut().limit = if n >= 10.0 { n } else { 0.0 })?)?;
    // a picture of what is on the screen, with a note beside it. Says where it lands
    let (s, f) = (screen.clone(), files.clone());
    let photo = move |name: String, note: String, picture: bool, most: Opt<u32>, bare: Opt<bool>, part: Opt<f64>| {
        let to = f.photo(&name, &note)?;
        if picture {
            s.borrow_mut().photos.push(Photo { name, most: most.0.unwrap_or(0), bare: bare.0.unwrap_or(false), part: part.0.unwrap_or(1.0) });
        }
        Some(to.display().to_string())
    };
    o.set("photo", Function::new(ctx.clone(), photo)?)?;
    // one of them again, as the file it is, and one that nobody wants any more
    let f = files.clone();
    let kept = move |ctx: Ctx<'js>, name: String| f.kept(&name).map(|b| TypedArray::<u8>::new(ctx, b)).transpose();
    o.set("kept", Function::new(ctx.clone(), kept)?)?;
    let f = files.clone();
    o.set("forget", Function::new(ctx.clone(), move |name: String| f.forget(&name))?)?;
    // pictures a second the screen can show, waiting, the card, memory in MB
    let s = screen.clone();
    let times = move || {
        let s = s.borrow();
        vec![s.hz, s.wait, s.card, memory()]
    };
    o.set("times", Function::new(ctx.clone(), times)?)?;
    o.set("card", e.get::<_, String>("card")?)?;
    e.set("screen", o)
}

/// Evens out the seconds between two pictures. The screen shows them at even distances, but a computer never measures it quite so; without
/// this everything that moves trembles a little.
#[derive(Default)]
pub struct Pace {
    owed: f64,
    next: Option<Instant>,
}
impl Pace {
    pub fn even(&mut self, secs: f64, per_second: f64) -> f64 {
        if per_second < 10.0 {
            return secs;
        }
        let one = 1.0 / per_second;
        let n = (secs / one).round().max(1.0);
        if n > 4.0 || (secs - n * one).abs() > one * 0.4 {
            self.owed = 0.0;
            return secs;
        }
        // what was rounded away is given back so slowly that nobody sees it, and the clock stays right
        self.owed += secs - n * one;
        let back = self.owed.clamp(-one * 0.02, one * 0.02);
        self.owed -= back;
        n * one + back
    }
    /// With a limit: when the next picture is due. None = now.
    pub fn due(&mut self, limit: f64) -> Option<Instant> {
        if limit <= 0.0 {
            self.next = None;
            return None;
        }
        let (now, step) = (Instant::now(), Duration::from_secs_f64(1.0 / limit));
        match self.next {
            Some(t) if t > now => Some(t),
            // a late one does not hurry the ones after it
            Some(t) => {
                self.next = Some(if now - t > step { now + step } else { t + step });
                None
            }
            None => {
                self.next = Some(now + step);
                None
            }
        }
    }
}

/// Memory this program uses, in MB. 0 = this system does not say.
pub fn memory() -> f64 {
    bytes().unwrap_or(0) as f64 / 1e6
}
#[cfg(target_os = "linux")]
fn bytes() -> Option<u64> {
    let all = std::fs::read_to_string("/proc/self/statm").ok()?;
    Some(all.split(' ').nth(1)?.parse::<u64>().ok()? * 4096)
}
#[cfg(target_os = "macos")]
fn bytes() -> Option<u64> {
    // rusage_info_v2 of libproc: the number that Activity Monitor shows is the tenth value after the 16 bytes of the name
    unsafe extern "C" {
        fn proc_pid_rusage(pid: i32, flavor: i32, buffer: *mut u64) -> i32;
    }
    let mut all = [0u64; 64];
    let good = unsafe { proc_pid_rusage(std::process::id() as i32, 2, all.as_mut_ptr()) } == 0;
    good.then_some(all[9])
}
#[cfg(target_os = "windows")]
fn bytes() -> Option<u64> {
    #[repr(C)]
    #[derive(Default)]
    struct Counters {
        size: u32,
        faults: u32,
        sizes: [usize; 8],
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetCurrentProcess() -> *mut u8;
        fn K32GetProcessMemoryInfo(process: *mut u8, to: *mut Counters, size: u32) -> i32;
    }
    let mut c = Counters { size: size_of::<Counters>() as u32, ..Default::default() };
    let good = unsafe { K32GetProcessMemoryInfo(GetCurrentProcess(), &mut c, c.size) } != 0;
    good.then_some(c.sizes[1] as u64)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn steps_come_out_even_and_the_clock_stays_right() {
        let mut p = Pace::default();
        let real = [0.0172, 0.0159, 0.0171, 0.0163, 0.0168, 0.0167];
        let (mut all, mut sum) = (0.0, 0.0);
        for i in 0..600 {
            let s = real[i % real.len()];
            let e = p.even(s, 60.0);
            assert!((e - 1.0 / 60.0).abs() < 0.0004, "{e}");
            (all, sum) = (all + s, sum + e);
        }
        assert!((all - sum).abs() < 0.03, "{all} {sum}");
        // a real stutter is not hidden
        assert_eq!(p.even(0.2, 60.0), 0.2);
    }
    #[test]
    fn a_limit_spreads_the_pictures() {
        let mut p = Pace::default();
        assert!(p.due(50.0).is_none());
        let next = p.due(50.0).expect("too early");
        assert!(next - Instant::now() <= Duration::from_millis(20));
        assert!(p.due(0.0).is_none());
    }
    #[test]
    fn this_program_uses_some_memory() {
        assert!(memory() > 1.0 && memory() < 100_000.0, "{}", memory());
    }
}
