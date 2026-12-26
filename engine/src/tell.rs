//! What went wrong: written down in a file next to the saves, said in a window when the game cannot go on. And how it goes away.
use std::{
    collections::VecDeque,
    fs::{self, File},
    io::Write,
    path::PathBuf,
    sync::Mutex,
};
#[cfg(not(target_os = "windows"))]
use std::process::Command;

struct Book {
    at: PathBuf,
    /// Made with the first line: a game without trouble leaves no file.
    file: Option<File>,
    lines: u32,
}
static BOOK: Mutex<Option<Book>> = Mutex::new(None);
/// The last things that were said, and where the player was: both go into a report.
static TRAIL: Mutex<VecDeque<String>> = Mutex::new(VecDeque::new());
static TALE: Mutex<String> = Mutex::new(String::new());
static LOST: Mutex<Option<String>> = Mutex::new(None);
/// More than this only says the same again.
const MOST: u32 = 400;

pub fn open(at: PathBuf) {
    if let Ok(mut b) = BOOK.lock() {
        *b = Some(Book { at, file: None, lines: 0 });
    }
}
fn trail(words: &str) {
    if let Ok(mut t) = TRAIL.lock() {
        if t.len() >= 80 {
            t.pop_front();
        }
        t.push_back(words.into());
    }
}
/// Said, but nothing to worry about.
pub fn say(words: &str) {
    trail(words);
    println!("{words}");
}
/// Where the player is now, in the words of the game.
pub fn tale(words: String) {
    if let Ok(mut t) = TALE.lock() {
        *t = words;
    }
}
/// The game cannot go on: everything that helps to find out why, in a file of its own next to the saves. Gives back where.
pub fn report(why: &str) -> String {
    let since = std::time::UNIX_EPOCH.elapsed().map_or(0, |t| t.as_secs());
    let at = PathBuf::from(place()).with_file_name(format!("crash-{since}.txt"));
    let (system, cpu, a) = (std::env::consts::OS, std::env::consts::ARCH, crate::about::about());
    let (name, version, own) = (&a.name, &a.version, env!("CARGO_PKG_VERSION"));
    let tale = TALE.lock().map(|t| t.clone()).unwrap_or_default();
    let trail = TRAIL.lock().map(|t| t.iter().cloned().collect::<Vec<_>>().join("\n")).unwrap_or_default();
    let memory = crate::screen::memory() as u32;
    let _ = fs::write(&at, format!("{name} {version}, Backlot {own}, {system} {cpu}, {memory} MB\n\n# Why\n{why}\n\n# Where\n{tale}\n\n# Before that\n{trail}\n"));
    at.display().to_string()
}
/// Writes a line down. Nothing is ever sent anywhere: the player decides who gets to see the file.
pub fn note(words: &str) {
    trail(words);
    eprintln!("{words}");
    let Ok(mut b) = BOOK.lock() else { return };
    let Some(b) = b.as_mut().filter(|b| b.lines < MOST) else { return };
    if b.file.is_none() {
        let _ = b.at.parent().map(fs::create_dir_all);
        // the one from last time stays, for whoever starts the game again before looking
        let _ = fs::rename(&b.at, b.at.with_extension("old.log"));
        b.file = File::create(&b.at).ok();
        if let Some(f) = &mut b.file {
            let since = std::time::UNIX_EPOCH.elapsed().map_or(0, |t| t.as_secs());
            let _ = writeln!(f, "{}, Backlot {}, {} {}, {since}", crate::about::about().name, env!("CARGO_PKG_VERSION"), std::env::consts::OS, std::env::consts::ARCH);
        }
    }
    b.lines += 1;
    if let Some(f) = &mut b.file {
        let _ = writeln!(f, "{words}").and_then(|_| f.flush());
    }
}
/// Where it is written down.
pub fn place() -> String {
    BOOK.lock().ok().and_then(|b| b.as_ref().map(|b| b.at.display().to_string())).unwrap_or_default()
}
/// A mistake in one picture is written down and the game goes on. A card that is gone, such as after its driver was changed, ends it.
pub fn watch(device: &wgpu::Device) {
    device.on_uncaptured_error(std::sync::Arc::new(|e| note(&format!("graphics card: {e}"))));
    device.set_device_lost_callback(|why, words| {
        if why != wgpu::DeviceLostReason::Destroyed
            && let Ok(mut l) = LOST.lock()
        {
            *l = Some(format!("The graphics card stopped working. Your game is kept; please start it again. {words}"));
        }
    });
}
pub fn lost() -> Option<String> {
    LOST.lock().ok()?.clone()
}

#[cfg(target_os = "windows")]
pub fn tell(title: &str, words: &str) {
    #[link(name = "user32")]
    unsafe extern "system" {
        fn MessageBoxW(window: *const u8, text: *const u16, title: *const u16, kind: u32) -> i32;
    }
    let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    unsafe { MessageBoxW(std::ptr::null(), wide(words).as_ptr(), wide(title).as_ptr(), 0x10) };
}
#[cfg(target_os = "macos")]
pub fn tell(title: &str, words: &str) {
    // handed over as arguments, so nothing in them can be read as a script
    let say = "on run a\ndisplay alert (item 1 of a) message (item 2 of a) as critical\nend run";
    let _ = Command::new("osascript").args(["-e", say, title, words]).status();
}
#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn tell(title: &str, words: &str) {
    let with = |program: &str, args: &[&str]| Command::new(program).args(args).status().is_ok_and(|s| s.success());
    let _ = with("zenity", &["--error", "--title", title, "--text", words])
        || with("kdialog", &["--title", title, "--error", words])
        || with("notify-send", &[title, words]);
}

/// Ends the program now. Taking the sound and the graphics card apart one by one can wait for ever on Windows, and
/// then the game would stay in memory after its window is gone. The system gives everything back by itself.
pub fn leave(code: i32) -> ! {
    let _ = (std::io::stdout().flush(), std::io::stderr().flush());
    #[cfg(target_os = "windows")]
    {
        #[link(name = "kernel32")]
        unsafe extern "system" {
            fn GetCurrentProcess() -> *mut u8;
            fn TerminateProcess(process: *mut u8, code: u32) -> i32;
        }
        unsafe { TerminateProcess(GetCurrentProcess(), code as u32) };
    }
    std::process::exit(code)
}
