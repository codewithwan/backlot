//! Saves, as files in the player's own folder. Nothing else on the disk can be reached from the script.
use std::{
    env, fs,
    io::Write,
    path::{Component, Path, PathBuf},
    sync::mpsc::{Sender, channel},
    thread,
};

/// A save is a few KB. Anything near this is a mistake.
const MOST: usize = 4_000_000;

enum Job {
    Write(PathBuf, String),
    /// Answers when everything before it is on the disk.
    Tell(Sender<()>),
}
pub struct Files {
    dir: PathBuf,
    /// To the thread that writes. A disk can take its time, and no picture should wait for it.
    desk: Sender<Job>,
    /// The folders with everything that belongs to the game.
    game: Vec<PathBuf>,
}
/// Where programs of this system keep the things of a player.
fn home() -> PathBuf {
    let at = |k: &str| env::var_os(k).map(PathBuf::from);
    let user = at("HOME").unwrap_or_else(|| ".".into());
    if cfg!(target_os = "windows") {
        at("APPDATA").unwrap_or(user)
    } else if cfg!(target_os = "macos") {
        user.join("Library/Application Support")
    } else {
        at("XDG_DATA_HOME").unwrap_or_else(|| user.join(".local/share"))
    }
}
/// Did all of it arrive? A computer that loses its power can leave an empty file or half of one.
fn whole(text: &str) -> bool {
    let t = text.trim();
    let ends = |a, b| t.len() > 1 && t.starts_with(a) && t.ends_with(b);
    !t.contains('\0') && (ends('{', '}') || ends('[', ']') || ends('"', '"') || (!t.is_empty() && !t.starts_with(['{', '[', '"'])))
}
fn copy_of(to: &Path) -> PathBuf {
    to.with_extension("before")
}
/// First beside it, then over it: whatever happens in between, one of them is whole.
fn put(to: &Path, text: &str) -> std::io::Result<()> {
    if let Some(dir) = to.parent() {
        fs::create_dir_all(dir)?;
    }
    if text.is_empty() {
        let _ = (fs::remove_file(copy_of(to)), fs::remove_file(to));
        return Ok(());
    }
    let new = to.with_extension("new");
    let mut f = fs::File::create(&new)?;
    f.write_all(text.as_bytes())?;
    f.sync_all()?;
    drop(f);
    // the one before stays as a copy, unless it is broken itself
    if fs::read_to_string(to).is_ok_and(|t| whole(&t)) {
        fs::rename(to, copy_of(to))?;
    }
    fs::rename(&new, to)
}
fn writer() -> Sender<Job> {
    let (desk, jobs) = channel();
    thread::spawn(move || {
        for j in jobs {
            match j {
                Job::Write(to, text) => {
                    if let Err(e) = put(&to, &text) {
                        crate::tell::note(&format!("{} could not be written: {e}", to.display()));
                    }
                }
                Job::Tell(who) => drop(who.send(())),
            }
        }
    });
    desk
}
impl Files {
    /// `saves` = somewhere else than where a player's things belong, such as for a test.
    pub fn new(folder: &str, saves: Option<PathBuf>, game: Vec<PathBuf>) -> Self {
        Self { dir: saves.unwrap_or_else(|| home().join(folder)), desk: writer(), game }
    }
    fn place(&self, name: &str) -> Option<PathBuf> {
        let good = !name.is_empty()
            && name.len() <= 40
            && !name.starts_with('.')
            && name.chars().all(|c| c.is_ascii_alphanumeric() || ".-_".contains(c));
        good.then(|| self.dir.join(format!("{name}.json")))
    }
    /// A file of the game itself, never one outside its folder.
    pub fn asset(&self, path: &str) -> Option<Vec<u8>> {
        let inside = Path::new(path).components().all(|c| matches!(c, Component::Normal(_)));
        inside.then(|| self.game.iter().find_map(|g| fs::read(g.join(path)).ok()))?
    }
    /// The save, or the one before it when it is broken.
    pub fn read(&self, name: &str) -> Option<String> {
        let at = self.place(name)?;
        self.settle();
        let good = |p: &Path| fs::read_to_string(p).ok().filter(|t| whole(t));
        good(&at).or_else(|| {
            let old = good(&copy_of(&at))?;
            crate::tell::note(&format!("{} was broken or gone, the one before it is used", at.display()));
            Some(old)
        })
    }
    pub fn write(&self, name: &str, text: &str) -> Result<(), String> {
        let to = self.place(name).ok_or("bad name")?;
        if text.len() > MOST {
            return Err("too long".into());
        }
        self.desk.send(Job::Write(to, text.into())).map_err(|e| e.to_string())
    }
    /// Waits until everything is on the disk.
    pub fn settle(&self) {
        let (tell, done) = channel();
        if self.desk.send(Job::Tell(tell)).is_ok() {
            let _ = done.recv_timeout(std::time::Duration::from_secs(5));
        }
    }
    /// Where a photo belongs, and what is said about it. Nothing for a bad name.
    pub fn photo(&self, name: &str, note: &str) -> Option<PathBuf> {
        let to = self.album(name)?;
        if note.len() > MOST || fs::create_dir_all(to.parent()?).is_err() {
            return None;
        }
        if !note.is_empty() {
            self.desk.send(Job::Write(to.clone(), note.into())).ok()?;
        }
        Some(to.with_extension("png"))
    }
    /// A photo that was taken earlier. Nothing while it is still on its way.
    pub fn kept(&self, name: &str) -> Option<Vec<u8>> {
        fs::read(self.album(name)?.with_extension("png")).ok()
    }
    /// Throws one photo away, and what was said about it.
    pub fn forget(&self, name: &str) {
        if let Some(at) = self.album(name) {
            let _ = (fs::remove_file(at.with_extension("png")), fs::remove_file(at));
        }
    }
    fn album(&self, name: &str) -> Option<PathBuf> {
        Some(self.dir.join("photos").join(self.place(name)?.file_name()?))
    }
    /// Where trouble is written down.
    pub fn log(&self) -> PathBuf {
        self.dir.join(format!("{}.log", crate::about::about().short))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_plain_names_are_files() {
        let f = Files::new("x", Some("x".into()), vec!["x".into()]);
        assert!(f.place("save").is_some());
        for bad in ["", ".ssh", "../save", "a/b", "a\\b", "c:save"] {
            assert!(f.place(bad).is_none() && f.photo(bad, "").is_none() && f.kept(bad).is_none(), "{bad}");
        }
    }
    fn scratch(name: &str) -> Files {
        Files::new("x", Some(env::temp_dir().join(format!("backlot-{name}-{}", std::process::id()))), vec!["x".into()])
    }
    #[test]
    fn a_photo_comes_back_until_it_is_forgotten() {
        let f = scratch("photo");
        assert_eq!(f.kept("me"), None);
        fs::write(f.photo("me", "").unwrap(), b"png").unwrap();
        assert_eq!(f.kept("me").as_deref(), Some(&b"png"[..]));
        f.forget("me");
        assert_eq!(f.kept("me"), None);
        let _ = fs::remove_dir_all(&f.dir);
    }
    #[test]
    fn a_save_comes_back() {
        let f = scratch("back");
        assert_eq!(f.read("save"), None);
        f.write("save", "[1]").unwrap();
        f.write("save", "[2]").unwrap();
        assert_eq!(f.read("save").as_deref(), Some("[2]"));
        f.write("save", "").unwrap();
        assert_eq!(f.read("save"), None);
        fs::remove_dir_all(&f.dir).unwrap();
    }
    #[test]
    fn a_broken_save_gives_the_one_before() {
        let f = scratch("broken");
        f.write("save", r#"{"level":7}"#).unwrap();
        f.write("save", r#"{"level":8}"#).unwrap();
        f.settle();
        for bad in ["", r#"{"level":"#, "\0\0\0\0"] {
            fs::write(f.dir.join("save.json"), bad).unwrap();
            assert_eq!(f.read("save").as_deref(), Some(r#"{"level":7}"#), "{bad:?}");
        }
        // a broken one never takes the place of the good copy
        f.write("save", r#"{"level":9}"#).unwrap();
        assert_eq!(f.read("save").as_deref(), Some(r#"{"level":9}"#));
        fs::write(f.dir.join("save.json"), "").unwrap();
        assert_eq!(f.read("save").as_deref(), Some(r#"{"level":7}"#));
        fs::remove_dir_all(&f.dir).unwrap();
    }
}
