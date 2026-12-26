//! PNG files as points, for the pictures on things.
use rquickjs::{Ctx, Object, Result, TypedArray};

/// Red, green, blue and how solid, from the top left. Nothing when it is no PNG.
fn open(raw: &[u8]) -> Option<(u32, u32, Vec<u8>)> {
    let mut d = png::Decoder::new(std::io::Cursor::new(raw));
    d.set_transformations(png::Transformations::normalize_to_color8() | png::Transformations::ALPHA);
    let mut r = d.read_info().ok()?;
    let mut data = vec![0; r.output_buffer_size()?];
    let i = r.next_frame(&mut data).ok()?;
    data.truncate(i.buffer_size());
    let whole = match i.color_type {
        png::ColorType::Rgba => data,
        png::ColorType::Rgb => data.chunks_exact(3).flat_map(|p| [p[0], p[1], p[2], 255]).collect(),
        png::ColorType::GrayscaleAlpha => data.chunks_exact(2).flat_map(|p| [p[0], p[0], p[0], p[1]]).collect(),
        png::ColorType::Grayscale => data.iter().flat_map(|&g| [g, g, g, 255]).collect(),
        png::ColorType::Indexed => return None,
    };
    Some((i.width, i.height, whole))
}
pub fn read<'js>(ctx: &Ctx<'js>, raw: &[u8]) -> Result<Option<Object<'js>>> {
    let Some((w, h, data)) = open(raw) else { return Ok(None) };
    let o = Object::new(ctx.clone())?;
    o.set("width", w)?;
    o.set("height", h)?;
    o.set("data", TypedArray::<u8>::new(ctx.clone(), data)?)?;
    Ok(Some(o))
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_picture_is_read_in_every_kind_of_colour() {
        for (kind, one, want) in [
            (png::ColorType::Rgb, vec![9, 8, 7], vec![9, 8, 7, 255]),
            (png::ColorType::Rgba, vec![9, 8, 7, 6], vec![9, 8, 7, 6]),
            (png::ColorType::Grayscale, vec![5], vec![5, 5, 5, 255]),
        ] {
            let mut to = vec![];
            let mut e = png::Encoder::new(&mut to, 1, 1);
            e.set_color(kind);
            e.write_header().unwrap().write_image_data(&one).unwrap();
            assert_eq!(super::open(&to), Some((1, 1, want)));
        }
        assert_eq!(super::open(b"no picture"), None);
    }
}
