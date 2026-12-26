//! Who the game is. The engine itself knows no game: its name, its folder and its colours stand in `about.txt` beside the script, one
//! `key: value` a line, written by `backlot pack` from `backlot.json`.
use std::{fs, path::Path, sync::OnceLock};

pub struct About {
    /// As people read it: on the window, in a message.
    pub name: String,
    /// The folder with the saves, such as `org.example.game`. It must never change once somebody has played.
    pub id: String,
    /// Small letters and dashes only: names of files.
    pub short: String,
    pub version: String,
    /// Behind everything before the first picture.
    pub back: [f64; 3],
    /// The second drawing of the splash.
    pub mark: String,
}
impl Default for About {
    fn default() -> Self {
        let is = str::to_string;
        Self { name: is("Backlot"), id: is("dev.backlot.unnamed"), short: is("backlot"), version: is("0"), back: [0.055, 0.063, 0.075], mark: is("assets/splash/mark.svg") }
    }
}
static NOW: OnceLock<About> = OnceLock::new();

/// `#1b1424` as three shares.
fn colour(s: &str) -> Option<[f64; 3]> {
    let n = u32::from_str_radix(s.strip_prefix('#').filter(|h| h.len() == 6)?, 16).ok()?;
    Some([16, 8, 0].map(|by| (n >> by & 255) as f64 / 255.0))
}
/// A word that may be the name of a file or a folder.
fn plain(s: &str) -> bool {
    !s.is_empty() && s.len() <= 80 && !s.starts_with('.') && s.chars().all(|c| c.is_ascii_alphanumeric() || ".-_".contains(c))
}
fn read(text: &str) -> About {
    let mut a = About::default();
    for (key, v) in text.lines().filter_map(|l| l.split_once(": ")) {
        let v = v.trim();
        match key {
            "name" if !v.is_empty() => a.name = v.into(),
            "id" if plain(v) => a.id = v.into(),
            "short" if plain(v) => a.short = v.into(),
            "version" => a.version = v.into(),
            "back" => a.back = colour(v).unwrap_or(a.back),
            "mark" => a.mark = v.into(),
            _ => {}
        }
    }
    a
}
pub fn open(dir: &Path) {
    let _ = NOW.set(read(&fs::read_to_string(dir.join("about.txt")).unwrap_or_default()));
}
pub fn about() -> &'static About {
    NOW.get_or_init(About::default)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_game_says_who_it_is() {
        let a = read("name: My Game\nid: org.my.game\nshort: my-game\nback: #ff0080\nnonsense\n");
        assert_eq!((a.name.as_str(), a.id.as_str(), a.short.as_str()), ("My Game", "org.my.game", "my-game"));
        assert!(a.back[0] > 0.99 && a.back[1] < 0.01);
    }
    #[test]
    fn a_folder_is_never_a_way_out() {
        for bad in ["../else", "a/b", ".hidden", "", "a\\b"] {
            assert_eq!(read(&format!("id: {bad}\n")).id, About::default().id, "{bad}");
        }
    }
}
