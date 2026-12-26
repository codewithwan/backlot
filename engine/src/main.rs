//! The engine of Backlot: a window, graphics, sound, saves. The game is script. Run: backlot [--game file.js] [--assets folder] [--shot picture.png --size 1280x800 --frames 30]
//! While we work on it: [--dev] keeps one window, behind the others, and plays the script anew when its file changes.
//! For players: [--seal file.js --to game.bin]
//! For tests: [--saves folder] [--test more.js] [--shot picture.png --splash seconds,ready,gone]
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod about;
mod app;
mod dev;
mod files;
mod gpu;
mod hear;
mod menus;
mod net;
mod pictures;
mod screen;
mod script;
mod seal;
mod shapes;
mod sound;
mod splash;
mod still;
mod tell;
mod ui;

use files::Files;
use std::{
    env, fs,
    path::{Path, PathBuf},
};

/// Where an installed game keeps its script: beside the program, or where this system wants it.
fn found() -> PathBuf {
    let own = env::current_exe().and_then(|p| p.canonicalize()).unwrap_or_default();
    let dir = own.parent().unwrap_or(Path::new("."));
    // on Linux the folder has the name of the program
    let share = format!("../share/{}", own.file_name().unwrap_or_default().to_string_lossy());
    ["game", "../Resources", share.as_str(), "."]
        .iter()
        .flat_map(|p| ["game.bin", "game.js"].map(|f| dir.join(p).join(f)))
        .find(|p| p.exists())
        .unwrap_or_else(|| dir.join("game/game.js"))
}
fn main() {
    // a finished game has no text window to complain in
    let words: Vec<String> = env::args().collect();
    // a test has nobody who could close the message
    let alone = words.iter().any(|w| w == "--test");
    #[cfg(not(debug_assertions))]
    std::panic::set_hook(Box::new(move |why| {
        let at = tell::report(&why.to_string());
        if !alone {
            tell::tell(&about::about().name, &format!("{why}\n\nEverything we need to know is in {at}"));
        }
    }));
    let after = |name: &str| words.iter().position(|w| w == name).and_then(|i| words.get(i + 1)).cloned();
    if let (Some(from), Some(to)) = (after("--seal"), after("--to")) {
        let done = fs::read_to_string(from).map_err(|e| e.to_string()).and_then(|t| seal::seal(&t)).and_then(|b| fs::write(to, b).map_err(|e| e.to_string()));
        if let Err(e) = &done {
            eprintln!("{e}");
        }
        tell::leave(done.is_err() as i32);
    }
    let dev = words.iter().any(|w| w == "--dev");
    let game = after("--game").map_or_else(found, PathBuf::from);
    about::open(game.parent().unwrap_or(Path::new(".")));
    // pictures and sounds lie next to the script, or in one more folder
    let beside = game.parent().unwrap_or(Path::new(".")).into();
    let assets = [Some(beside), after("--assets").map(PathBuf::from)].into_iter().flatten().collect();
    let watch = dev.then(|| dev::Watch::new(&game));
    let code = move || fs::read(&game).map_err(|e| format!("{}: {e}", game.display())).and_then(seal::Code::read);
    let files = Files::new(&about::about().id, after("--saves").map(PathBuf::from), assets);
    tell::open(files.log());
    let test = after("--test").and_then(|t| fs::read_to_string(t).ok());
    let picture = after("--shot");
    let seen = picture.is_none();
    let done = match picture {
        Some(to) => {
            let size = after("--size").unwrap_or_else(|| "1280x800".into());
            let (w, h) = size.split_once('x').and_then(|(w, h)| Some((w.parse().ok()?, h.parse().ok()?))).unwrap_or((1280, 800));
            let frames = after("--frames").and_then(|n| n.parse().ok()).unwrap_or(30);
            if let Some(when) = after("--splash") {
                let n: Vec<f32> = when.split(',').filter_map(|n| n.parse().ok()).collect();
                still::splash(files, (w, h), [0, 1, 2].map(|i| n.get(i).copied().unwrap_or(0.0)), to.into())
            } else {
                {
                    let again = after("--again").and_then(|n| n.parse().ok());
                    still::shot(files, (dev, again), Box::new(code), test.as_deref(), (w, h), frames, to.into())
                }
            }
        }
        None => app::run(files, Box::new(code), test, watch),
    };
    if let Err(e) = done {
        tell::note(&e);
        let at = tell::report(&e);
        if seen && !alone {
            tell::tell(&about::about().name, &format!("{e}\n\nEverything we need to know is in {at}"));
        }
        tell::leave(1);
    }
}
