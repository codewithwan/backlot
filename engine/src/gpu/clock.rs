//! How long the graphics card itself needed, when it can tell. A picture is asked now and answers some pictures later; nobody waits for it.
use std::sync::{
    Arc,
    atomic::{AtomicU8, Ordering::Relaxed},
};

const FREE: u8 = 0;
const ASKED: u8 = 1;
const HERE: u8 = 2;
/// Written, but only a later picture may collect it: Metal has the end of a pass ready no sooner. From here it counts up to RIPE.
const DONE: u8 = 3;
const RIPE: u8 = DONE + 2;

struct Slot {
    times: wgpu::QuerySet,
    raw: wgpu::Buffer,
    out: wgpu::Buffer,
    state: Arc<AtomicU8>,
}
pub struct Clock {
    slots: Vec<Slot>,
    now: Option<usize>,
    /// Nanoseconds of one tick.
    tick: f32,
    pub ms: f32,
}
impl Clock {
    pub fn new(d: &wgpu::Device, q: &wgpu::Queue) -> Self {
        let can = d.features().contains(wgpu::Features::TIMESTAMP_QUERY);
        let buffer = |usage| d.create_buffer(&wgpu::BufferDescriptor { label: None, size: 16, usage, mapped_at_creation: false });
        let slot = || Slot {
            times: d.create_query_set(&wgpu::QuerySetDescriptor { label: None, ty: wgpu::QueryType::Timestamp, count: 2 }),
            raw: buffer(wgpu::BufferUsages::QUERY_RESOLVE | wgpu::BufferUsages::COPY_SRC),
            out: buffer(wgpu::BufferUsages::MAP_READ | wgpu::BufferUsages::COPY_DST),
            state: Arc::default(),
        };
        Self { slots: (0..if can { 8 } else { 0 }).map(|_| slot()).collect(), now: None, tick: q.get_timestamp_period(), ms: 0.0 }
    }
    /// Reads what has come back, and looks for a free place for the next picture.
    pub fn begin(&mut self) {
        for s in &self.slots {
            if s.state.load(Relaxed) == HERE {
                if let Ok(data) = s.out.slice(..).get_mapped_range() {
                    let t: Vec<u64> = bytemuck::pod_collect_to_vec(&data);
                    // an end before its beginning is an answer that came too early
                    if t[1] > t[0] && t[0] > 0 {
                        self.ms = (t[1] - t[0]) as f32 * self.tick / 1e6;
                    }
                }
                s.out.unmap();
                s.state.store(FREE, Relaxed);
            }
        }
        self.now = self.slots.iter().position(|s| s.state.load(Relaxed) == FREE);
    }
    /// For the first pass of a picture, the last one, or the only one.
    pub fn writes(&self, first: bool, last: bool) -> Option<wgpu::RenderPassTimestampWrites<'_>> {
        let s = &self.slots[self.now?];
        (first || last).then_some(wgpu::RenderPassTimestampWrites {
            query_set: &s.times,
            beginning_of_pass_write_index: first.then_some(0),
            end_of_pass_write_index: last.then_some(1),
        })
    }
    /// Collects what an earlier picture left behind.
    pub fn copy(&self, enc: &mut wgpu::CommandEncoder) {
        for s in self.slots.iter().filter(|s| s.state.load(Relaxed) == RIPE) {
            enc.resolve_query_set(&s.times, 0..2, &s.raw, 0);
            enc.copy_buffer_to_buffer(&s.raw, 0, &s.out, 0, 16);
        }
    }
    /// After the picture has been handed over.
    pub fn ask(&mut self) {
        for s in &self.slots {
            match s.state.load(Relaxed) {
                RIPE => {
                    s.state.store(ASKED, Relaxed);
                    let state = s.state.clone();
                    s.out.slice(..).map_async(wgpu::MapMode::Read, move |r| state.store(if r.is_ok() { HERE } else { FREE }, Relaxed));
                }
                n @ DONE..RIPE => s.state.store(n + 1, Relaxed),
                _ => {}
            }
        }
        if let Some(i) = self.now.take() {
            self.slots[i].state.store(DONE, Relaxed);
        }
    }
}
