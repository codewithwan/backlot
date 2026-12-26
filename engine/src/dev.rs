//! While we work on the game: one window that stays where it is. When the packed script changes, it is played anew in the same window, from
//! where the player was. A mistake is said, and the window waits for the next change instead of going away.
use crate::app::{Read, Running};
use crate::files::Files;
use crate::gpu::Gpu;
use crate::screen::Shared;
use crate::script::{Script, Start};
use crate::sound::Sound;
use std::{
    cell::RefCell,
    fs,
    path::{Path, PathBuf},
    rc::Rc,
    time::{Duration, Instant, SystemTime},
};

pub const OFTEN: Duration = Duration::from_millis(250);

pub struct Watch {
    file: PathBuf,
    was: Option<SystemTime>,
    looked: Instant,
    /// Something is wrong with the script that is there now.
    broken: bool,
}
impl Watch {
    pub fn new(file: &Path) -> Self {
        Self { file: file.into(), was: written(file), looked: Instant::now(), broken: false }
    }
    pub fn broke(&mut self, on: &Running, why: &str) {
        self.broken = true;
        crate::tell::note(why);
        on.window.set_title(&format!("{} Dev: a mistake, see the log", crate::about::about().name));
    }
    /// Plays the new script when there is one. True: there is nothing to draw until the next one.
    pub fn look(&mut self, on: &mut Running, files: &Rc<Files>, code: &Read) -> bool {
        if self.looked.elapsed() < OFTEN {
            return self.broken;
        }
        self.looked = Instant::now();
        let now = written(&self.file);
        if now == self.was || now.is_none() {
            return self.broken;
        }
        self.was = now;
        let start = Instant::now();
        let (size, scale) = (on.window.inner_size(), on.window.scale_factor());
        let room = (size.width as f64 / scale, size.height as f64 / scale, scale);
        match renew(&on.script, &on.gpu, &on.screen, files, code, Sound::new(true), room) {
            Ok(script) => {
                (on.script, on.last) = (script, Instant::now());
                self.broken = false;
                on.window.set_title(&format!("{} Dev", crate::about::about().name));
                crate::tell::say(&format!("the new script plays after {} ms", start.elapsed().as_millis()));
            }
            Err(e) => self.broke(on, &e),
        }
        self.broken
    }
}
fn written(file: &Path) -> Option<SystemTime> {
    fs::metadata(file).and_then(|m| m.modified()).ok()
}
/// The new script takes the place of the old one, on the same card and with the same saves.
pub fn renew(old: &Script, gpu: &Rc<RefCell<Gpu>>, screen: &Shared, files: &Rc<Files>, code: &Read, sound: Sound, (w, h, scale): (f64, f64, f64)) -> Result<Script, String> {
    let carried = old.carry();
    let _ = old.keep();
    files.settle();
    let code = code()?;
    gpu.borrow_mut().fresh();
    let script = Script::new(gpu.clone(), files.clone(), sound, screen, code, &Start { dev: true, carried, still: false })?;
    while script.load(w, h, scale)? < 1.0 {}
    Ok(script)
}
