//! The packed game for players: machine words of the script engine instead of text, small, and scrambled. Nobody who opens the folder finds a
//! line to read. It keeps honest people honest and lazy people out; whoever is patient enough can take apart any program that runs on their
//! own computer, one written in Rust as well. See docs/ENGINE.md.
use rquickjs::{CatchResultExt, Context, Ctx, Module, Runtime, WriteOptions};

const MARK: &[u8; 4] = b"RKT1";
/// Not in the text of the program in one piece.
const SEEDS: [u64; 4] = [0x9f3c_51e7_0b8a_d264, 0x4d17_a6f0_c39e_825b, 0xe2b8_6d05_71fa_3c94, 0x16ca_f83b_9d42_e07f];

/// What the engine plays: text while we work on it, or sealed.
pub enum Code {
    Text(String),
    Sealed(Vec<u8>),
}
impl Code {
    pub fn read(raw: Vec<u8>) -> Result<Self, String> {
        if raw.starts_with(MARK) {
            open(&raw).map(Self::Sealed).ok_or_else(|| "the game file is damaged, please install it again".into())
        } else {
            String::from_utf8(raw).map(Self::Text).map_err(|e| e.to_string())
        }
    }
    pub fn run(self, ctx: &Ctx) -> rquickjs::Result<()> {
        match self {
            Self::Text(t) => ctx.eval::<(), _>(t),
            Self::Sealed(words) => {
                // the script goes on using these for as long as it lives, which is as long as the program
                let words: &'static [u8] = Vec::leak(words);
                // made by `seal` below with the same engine, and checked on the way in
                let (_, done) = unsafe { Module::load(ctx.clone(), words) }?.eval()?;
                done.finish()
            }
        }
    }
}
/// Four numbers that go round and round: a different byte for every place, from the same start every time.
struct Stream([u64; 4]);
impl Stream {
    fn new(salt: u64) -> Self {
        let mut s = Self(SEEDS.map(|k| k.rotate_left((salt % 61) as u32) ^ salt.wrapping_mul(0x2545_f491_4f6c_dd1d)));
        for _ in 0..16 {
            s.next();
        }
        s
    }
    fn next(&mut self) -> u64 {
        let s = &mut self.0;
        let out = s[1].wrapping_mul(5).rotate_left(7).wrapping_mul(9);
        let t = s[1] << 17;
        s[2] ^= s[0];
        s[3] ^= s[1];
        s[1] ^= s[2];
        s[0] ^= s[3];
        s[2] ^= t;
        s[3] = s[3].rotate_left(45);
        out
    }
    fn over(&mut self, data: &mut [u8]) {
        for part in data.chunks_mut(8) {
            for (b, k) in part.iter_mut().zip(self.next().to_le_bytes()) {
                *b ^= k;
            }
        }
    }
}
fn sum(data: &[u8]) -> u64 {
    data.iter().fold(0xcbf2_9ce4_8422_2325, |h, b| (h ^ *b as u64).wrapping_mul(0x0100_0000_01b3))
}
fn close(words: &[u8]) -> Vec<u8> {
    let salt = sum(words);
    let mut inner = miniz_oxide::deflate::compress_to_vec(words, 8);
    Stream::new(salt).over(&mut inner);
    [MARK.as_slice(), &salt.to_le_bytes(), &inner].concat()
}
fn open(raw: &[u8]) -> Option<Vec<u8>> {
    let salt = u64::from_le_bytes(raw.get(4..12)?.try_into().ok()?);
    let mut inner = raw[12..].to_vec();
    Stream::new(salt).over(&mut inner);
    let words = miniz_oxide::inflate::decompress_to_vec(&inner).ok()?;
    // half a download must never be run
    (sum(&words) == salt).then_some(words)
}
/// Text in, sealed file out. Has to be done by the engine that will play it.
pub fn seal(text: &str) -> Result<Vec<u8>, String> {
    let rt = Runtime::new().map_err(|e| e.to_string())?;
    rt.set_max_stack_size(8 << 20);
    let context = Context::full(&rt).map_err(|e| e.to_string())?;
    let words = context.with(|ctx| {
        // places stay in it, so a report of a crash can be read with our own map; the text does not
        let how = WriteOptions { strip_source: true, strip_debug: false, ..Default::default() };
        Module::declare(ctx.clone(), "game", text).and_then(|m| m.write(how)).catch(&ctx).map_err(|e| e.to_string())
    })?;
    Ok(close(&words))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_sealed_script_runs_and_cannot_be_read() {
        let raw = seal("globalThis.answer = ['paddy field', 6 * 7]").unwrap();
        assert!(!raw.windows(5).any(|w| w == b"paddy"));
        let rt = Runtime::new().unwrap();
        Context::full(&rt).unwrap().with(|ctx| {
            Code::read(raw).unwrap().run(&ctx).unwrap();
            assert_eq!(ctx.eval::<i32, _>("answer[1]").unwrap(), 42);
        });
    }
    #[test]
    fn a_damaged_one_does_not_run() {
        let mut raw = seal("globalThis.a = 1").unwrap();
        let last = raw.len() - 1;
        raw[last / 2] ^= 1;
        assert!(Code::read(raw).is_err());
    }
}
