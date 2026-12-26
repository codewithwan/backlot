//! Reads the land that tools/land.ts made beforehand.
use miniz_oxide::inflate::decompress_to_vec_zlib;
use rquickjs::{Array, Ctx, IntoJs, Object, Result, TypedArray, Value};

pub enum Numbers {
    F32(Vec<f32>),
    U16(Vec<u16>),
    U32(Vec<u32>),
    U8(Vec<u8>),
}
/// The plan (which numbers belong to which shape) and the numbers.
pub struct Shapes {
    pub plan: String,
    pub numbers: Vec<Numbers>,
}
fn word(raw: &[u8], i: usize) -> Option<usize> {
    Some(u32::from_le_bytes(raw.get(i * 4..i * 4 + 4)?.try_into().ok()?) as usize)
}
/// Distances back into whole numbers.
fn whole(bytes: &[u8], step: usize) -> Vec<i32> {
    let n = bytes.len() / 4;
    let mut out = vec![0i32; n];
    for i in 0..n {
        let z = (0..4).fold(0u32, |z, b| z | (bytes[b * n + i] as u32) << (b * 8));
        let d = (z >> 1) as i32 ^ -((z & 1) as i32);
        out[i] = d.wrapping_add(if i >= step { out[i - step] } else { 0 });
    }
    out
}
pub fn read(file: &[u8]) -> Option<Shapes> {
    let raw = decompress_to_vec_zlib(file).ok()?;
    let (text, count) = (word(&raw, 0)?, word(&raw, 1)?);
    let mut at = (2 + count * 4) * 4;
    let plan = String::from_utf8(raw.get(at..at + text)?.to_vec()).ok()?;
    at += text;
    let mut numbers = vec![];
    for i in 0..count {
        let q = |k: usize| word(&raw, 2 + i * 4 + k);
        let (kind, n, step, fine) = (q(0)?, q(1)?, q(2)?, q(3)? as f32);
        let all = whole(raw.get(at..at + n * 4)?, step);
        at += n * 4;
        numbers.push(match kind {
            0 => Numbers::F32(all.iter().map(|&v| v as f32 / fine).collect()),
            1 => Numbers::U16(all.iter().map(|&v| v as u16).collect()),
            2 => Numbers::U32(all.iter().map(|&v| v as u32).collect()),
            _ => Numbers::U8(all.iter().map(|&v| v as u8).collect()),
        });
    }
    Some(Shapes { plan, numbers })
}
impl<'js> IntoJs<'js> for Shapes {
    fn into_js(self, ctx: &Ctx<'js>) -> Result<Value<'js>> {
        let (o, list) = (Object::new(ctx.clone())?, Array::new(ctx.clone())?);
        for (i, n) in self.numbers.into_iter().enumerate() {
            match n {
                Numbers::F32(v) => list.set(i, TypedArray::new(ctx.clone(), v)?)?,
                Numbers::U16(v) => list.set(i, TypedArray::new(ctx.clone(), v)?)?,
                Numbers::U8(v) => list.set(i, TypedArray::new(ctx.clone(), v)?)?,
                Numbers::U32(v) => list.set(i, TypedArray::new(ctx.clone(), v)?)?,
            }
        }
        o.set("plan", self.plan)?;
        o.set("numbers", list)?;
        o.into_js(ctx)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn distances_add_up() {
        // 5, 3, 4 written as 5, -2, 1 → 10, 3, 2 in the first bytes
        assert_eq!(whole(&[10, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1), [5, 3, 4]);
    }
    #[test]
    fn a_broken_file_is_no_land() {
        assert!(read(b"nothing").is_none());
    }
}
