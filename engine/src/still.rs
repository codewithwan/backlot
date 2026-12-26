//! Pictures without a window: for tests, and to look at something that only lasts a moment.
use crate::app::Read;
use crate::files::Files;
use crate::gpu::{Gpu, Target};
use crate::script::{Script, Start};
use crate::sound::Sound;
use crate::splash::Splash;
use std::{cell::RefCell, path::PathBuf, rc::Rc, time::Instant};

/// The clock of the script at the first picture: later than anything it has seen while loading.
const START: f64 = 1e6;

/// Draws a while without any window and keeps the last picture. `test` = more script, whose `test(n)` runs before every picture.
/// `again` = after this many pictures the script is played anew, as when somebody changed it in `--dev`.
pub fn shot(files: Files, (dev, again): (bool, Option<u32>), code: Read, test: Option<&str>, (w, h): (u32, u32), frames: u32, to: PathBuf) -> Result<(), String> {
    let gpu = Rc::new(RefCell::new(Gpu::new(Target::Picture(w, h))?));
    println!("{}", gpu.borrow().name);
    let start = Instant::now();
    let (files, screen) = (Rc::new(files), Rc::default());
    let mut script = Script::new(gpu.clone(), files.clone(), Sound::new(false), &screen, code()?, &Start { dev, still: true, ..Default::default() })?;
    // time goes on with every step, not with the clock on the wall
    let mut now = START - 1e5;
    script.time.set(Some(now));
    while script.load(w as f64, h as f64, 1.0)? < 1.0 {
        now += 16.0;
        script.time.set(Some(now));
    }
    println!("ready after {} ms", start.elapsed().as_millis());
    if let Some(t) = test {
        script.eval(t)?;
    }
    let mut took = vec![];
    for i in 0..frames {
        if again == Some(i) {
            script = crate::dev::renew(&script, &gpu, &screen, &files, &code, Sound::new(false), (w as f64, h as f64, 1.0))?;
            println!("played anew");
        }
        script.time.set(Some(START + i as f64 * 1000.0 / 60.0));
        script.test(i)?;
        let t = Instant::now();
        script.frame(1.0 / 60.0, w as f64, h as f64, 1.0)?;
        script.photos(&gpu, &screen, &files);
        // a picture here stands for a moment that lasts: whoever asks for the photo in the next one finds it
        gpu.borrow().developed();
        took.push((t.elapsed().as_secs_f64() * 1000.0, i));
    }
    took.sort_by(|a, b| a.0.total_cmp(&b.0));
    let last = script.last.borrow();
    let gist = gpu.borrow_mut().shot(&last.orders, last.back, script.menus.borrow().both(), &to)?;
    println!(
        "script per picture: {:.2} ms, slowest {:.2} ms, {} triangles",
        took[took.len() / 2].0,
        took[took.len() - 1].0,
        gpu.borrow().triangles
    );
    // where it stumbled: the picture and what it cost
    let slow: Vec<String> = took.iter().rev().take(12).map(|(ms, i)| format!("{i}:{ms:.0}")).collect();
    println!("slowest pictures: {}", slow.join(" "));
    println!("seen: {gist}");
    Ok(())
}

/// The splash as a file: seconds, how much is ready, how much of it is gone.
pub fn splash(files: Files, (w, h): (u32, u32), when: [f32; 3], to: PathBuf) -> Result<(), String> {
    Splash::shot(&mut Gpu::new(Target::Picture(w, h))?, &files, when, &to)
}
