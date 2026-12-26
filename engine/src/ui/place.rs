//! Reads how a box wants to be laid out. The words are those of a browser, so one style serves both.
use taffy::{
    Display, FlexDirection, GridTemplateTracks, Line, Overflow, Point, Position, Rect, Size, Style,
    style::{Dimension, GridAutoTracks, GridTemplateComponent, LengthPercentage, LengthPercentageAuto, TrackSizingFunction},
};

/// One to four values, as in "4px 8px": top, right, bottom, left.
fn sides<T: std::str::FromStr + Clone>(v: &str) -> Option<[T; 4]> {
    let q: Vec<T> = v.split_whitespace().map(|p| p.parse().ok()).collect::<Option<_>>()?;
    let at = |i: usize| q[i].clone();
    Some(match q.len() {
        1 => [at(0), at(0), at(0), at(0)],
        2 => [at(0), at(1), at(0), at(1)],
        3 => [at(0), at(1), at(2), at(1)],
        4 => [at(0), at(1), at(2), at(3)],
        _ => return None,
    })
}
fn rect<T: std::str::FromStr + Clone>(v: &str) -> Option<Rect<T>> {
    let [top, right, bottom, left] = sides::<T>(v)?;
    Some(Rect { left, right, top, bottom })
}
fn tracks(v: &str) -> Option<Vec<GridTemplateComponent<String>>> {
    if v == "none" {
        return Some(vec![]);
    }
    Some(v.parse::<GridTemplateTracks<String, GridTemplateComponent<String>>>().ok()?.tracks)
}
fn auto_tracks(v: &str) -> Option<Vec<TrackSizingFunction>> {
    Some(v.parse::<GridAutoTracks>().ok()?.0)
}
fn line(v: &str) -> Option<Line<taffy::GridPlacement<String>>> {
    let (a, b) = v.split_once('/').unwrap_or((v, "auto"));
    Some(Line { start: a.trim().parse().ok()?, end: b.trim().parse().ok()? })
}
fn ratio(v: &str) -> Option<f32> {
    let (a, b) = v.split_once('/').unwrap_or((v, "1"));
    Some(a.trim().parse::<f32>().ok()? / b.trim().parse::<f32>().ok()?)
}

fn sizes(s: &mut Style, name: &str, v: &str) -> Option<bool> {
    let auto = || v.parse::<LengthPercentageAuto>().ok();
    match name {
        "width" => s.size.width = v.parse::<Dimension>().ok()?,
        "height" => s.size.height = v.parse::<Dimension>().ok()?,
        "min-width" => s.min_size.width = auto()?,
        "min-height" => s.min_size.height = auto()?,
        "max-width" => s.max_size.width = auto()?,
        "max-height" => s.max_size.height = auto()?,
        "inset" => s.inset = rect(v)?,
        "margin" => s.margin = rect(v)?,
        "padding" => s.padding = rect(v)?,
        "border-width" => s.border = rect::<LengthPercentage>(v)?,
        "gap" => {
            let (row, column) = v.split_once(' ').unwrap_or((v, v));
            s.gap = Size { width: column.parse().ok()?, height: row.parse().ok()? };
        }
        "aspect-ratio" => s.aspect_ratio = Some(ratio(v)?),
        _ => return Some(false),
    }
    Some(true)
}
fn order(s: &mut Style, name: &str, v: &str) -> Option<bool> {
    match name {
        "flex-direction" => {
            s.flex_direction = match v {
                "column" => FlexDirection::Column,
                "row-reverse" => FlexDirection::RowReverse,
                "column-reverse" => FlexDirection::ColumnReverse,
                _ => FlexDirection::Row,
            }
        }
        "flex-wrap" => s.flex_wrap = v.parse().ok()?,
        "flex-grow" => s.flex_grow = v.parse().ok()?,
        "flex-shrink" => s.flex_shrink = v.parse().ok()?,
        "flex-basis" => s.flex_basis = v.parse().ok()?,
        "align-items" => s.align_items = v.parse().ok()?,
        "align-self" => s.align_self = Some(v.parse().ok()?),
        "align-content" => s.align_content = v.parse().ok()?,
        "justify-items" => s.justify_items = v.parse().ok()?,
        "justify-self" => s.justify_self = Some(v.parse().ok()?),
        "justify-content" => s.justify_content = v.parse().ok()?,
        "grid-template-columns" => s.grid_template_columns = tracks(v)?.into(),
        "grid-template-rows" => s.grid_template_rows = tracks(v)?.into(),
        "grid-auto-columns" => s.grid_auto_columns = auto_tracks(v)?.into(),
        "grid-auto-rows" => s.grid_auto_rows = auto_tracks(v)?.into(),
        "grid-auto-flow" => s.grid_auto_flow = v.parse().ok()?,
        "grid-row" => s.grid_row = line(v)?,
        "grid-column" => s.grid_column = line(v)?,
        _ => return Some(false),
    }
    Some(true)
}
fn one(s: &mut Style, name: &str, v: &str) -> Option<()> {
    match name {
        "display" => {
            s.display = match v {
                "none" => Display::None,
                "flex" | "inline-flex" => Display::Flex,
                "grid" | "inline-grid" => Display::Grid,
                "inline-block" => Display::FlowRoot,
                _ => Display::Block,
            }
        }
        "position" => {
            s.position = match v {
                "absolute" => Position::Absolute,
                "fixed" => Position::Fixed,
                "relative" => Position::Relative,
                _ => Position::Static,
            }
        }
        "overflow" => {
            let kind = match v {
                "hidden" | "clip" => Overflow::Hidden,
                "auto" | "scroll" => Overflow::Scroll,
                _ => Overflow::Visible,
            };
            s.overflow = Point { x: kind, y: kind };
        }
        _ => return (sizes(s, name, v)? || order(s, name, v)?).then_some(()),
    }
    Some(())
}
/// What cannot be read is left out and named in `wrong`.
pub fn read(text: &str, wrong: &mut String) -> Style {
    let mut s = Style { display: Display::Block, ..Default::default() };
    for (name, v) in text.split(';').filter_map(|p| p.split_once(':')) {
        if one(&mut s, name, v.trim()).is_none() {
            wrong.push_str(&format!("{name}: {v}; "));
        }
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_what_a_style_sheet_says() {
        let mut wrong = String::new();
        let s = read(
            "display:grid;width:40%;height:12px;margin:0px auto;padding:1px 2px 3px;gap:4px 8px;grid-template-columns:repeat(3, 1fr) minmax(0px, 560px);\
             grid-row:1 / 3;align-items:center;overflow:auto;aspect-ratio:3 / 2;inset:auto 0px 0px auto",
            &mut wrong,
        );
        assert_eq!(wrong, "");
        assert_eq!(s.display, Display::Grid);
        assert_eq!(s.gap.width, "8px".parse().unwrap());
        assert_eq!(s.padding.bottom, "3px".parse().unwrap());
        assert_eq!(s.grid_template_columns.len(), 2);
        assert_eq!(s.aspect_ratio, Some(1.5));
    }
    #[test]
    fn names_what_it_cannot_read() {
        let mut wrong = String::new();
        read("width:calm;colour:red", &mut wrong);
        assert_eq!(wrong, "width: calm; colour: red; ");
    }
}
