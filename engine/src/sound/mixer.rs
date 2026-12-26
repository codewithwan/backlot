//! What is heard: a small tree of volumes, with recordings hanging in it. The script moves the volumes, a thread of the sound card mixes.
use std::{collections::HashMap, sync::Arc};

/// The volume everything ends in.
pub const OUT: u32 = 0;
/// Volumes are worked out anew after this many samples, and slide in between.
const STEP: usize = 64;

/// A recording: left and right by turns.
pub struct Clip {
    pub rate: u32,
    pub samples: Vec<i16>,
}
impl Clip {
    pub fn secs(&self) -> f64 {
        self.samples.len() as f64 / 2.0 / self.rate as f64
    }
}
/// What a volume was told to do, and from when.
#[derive(Clone, Copy, Debug)]
pub enum Plan {
    Set(f32),
    /// Straight there from the plan before, arriving at its time.
    Ramp(f32),
    /// Closer and closer to it, this many seconds slow.
    Toward(f32, f32),
}
struct Volume {
    to: u32,
    from: (f64, f32, Plan),
    plans: Vec<(f64, Plan)>,
    now: f32,
    before: f32,
}
fn follow((t0, v, plan): (f64, f32, Plan), t: f64) -> f32 {
    match plan {
        Plan::Set(v) | Plan::Ramp(v) => v,
        Plan::Toward(to, slow) => to + (v - to) * (-(t - t0) / (slow as f64).max(1e-4)).exp() as f32,
    }
}
impl Volume {
    fn new(to: u32) -> Self {
        Self { to, from: (0.0, 1.0, Plan::Set(1.0)), plans: vec![], now: 1.0, before: 1.0 }
    }
    fn at(&mut self, t: f64) -> f32 {
        while let Some(&(when, plan)) = self.plans.first().filter(|p| p.0 <= t) {
            self.from = (when, follow(self.from, when), plan);
            if let Plan::Set(v) | Plan::Ramp(v) = plan {
                self.from.1 = v;
            }
            self.plans.remove(0);
        }
        if let Some(&(end, Plan::Ramp(to))) = self.plans.first() {
            let (start, v) = (self.from.0, follow(self.from, t));
            return v + (to - v) * (((t - start) / (end - start).max(1e-6)) as f32).clamp(0.0, 1.0);
        }
        follow(self.from, t)
    }
}
struct Voice {
    clip: Arc<Clip>,
    to: u32,
    start: f64,
    /// Where in the recording, in its own samples.
    at: f64,
    pace: f64,
}
pub struct Mixer {
    pub rate: f64,
    done: u64,
    volumes: HashMap<u32, Volume>,
    voices: Vec<Voice>,
    pub paused: bool,
}
impl Mixer {
    pub fn new(rate: f64) -> Self {
        Self { rate, done: 0, volumes: HashMap::from([(OUT, Volume::new(OUT))]), voices: vec![], paused: false }
    }
    pub fn now(&self) -> f64 {
        self.done as f64 / self.rate
    }
    pub fn volume(&mut self, id: u32, to: u32) {
        self.volumes.entry(id).or_insert_with(|| Volume::new(to)).to = to;
    }
    /// Whatever still hangs in it is no longer heard.
    pub fn forget(&mut self, id: u32) {
        self.volumes.remove(&id);
    }
    pub fn plan(&mut self, id: u32, when: f64, plan: Plan) {
        let now = self.now();
        let Some(v) = self.volumes.get_mut(&id) else { return };
        let when = when.max(now);
        let i = v.plans.partition_point(|p| p.0 <= when);
        v.plans.insert(i, (when, plan));
    }
    pub fn cancel(&mut self, id: u32, from: f64) {
        if let Some(v) = self.volumes.get_mut(&id) {
            v.plans.retain(|p| p.0 < from);
        }
    }
    pub fn value(&mut self, id: u32) -> f32 {
        let now = self.now();
        self.volumes.get_mut(&id).map_or(0.0, |v| v.at(now))
    }
    /// `from` = where in the recording it begins, in seconds.
    pub fn play(&mut self, clip: Arc<Clip>, to: u32, start: f64, pace: f64, from: f64) {
        let at = from.max(0.0) * clip.rate as f64;
        self.voices.push(Voice { clip, to, start, at, pace });
    }
    pub fn playing(&self) -> usize {
        self.voices.len()
    }
    /// How loud a volume lets things through, all the way down: at the start of this step and at its end.
    fn through(&self, mut id: u32) -> Option<(f32, f32)> {
        let (mut a, mut b) = (1.0, 1.0);
        for _ in 0..8 {
            let v = self.volumes.get(&id)?;
            a *= v.before;
            b *= v.now;
            if id == OUT {
                return Some((a, b));
            }
            id = v.to;
        }
        None
    }
    /// Fills pairs of left and right.
    pub fn mix(&mut self, out: &mut [[f32; 2]]) {
        out.fill([0.0; 2]);
        if self.paused {
            return;
        }
        for part in out.chunks_mut(STEP) {
            self.step(part);
        }
        for side in out.iter_mut().flatten() {
            *side = soft(*side);
        }
    }
    fn step(&mut self, out: &mut [[f32; 2]]) {
        let (t, rate) = (self.now(), self.rate);
        self.done += out.len() as u64;
        let end = self.now();
        for v in self.volumes.values_mut() {
            v.before = v.now;
            v.now = v.at(end);
        }
        let mut voices = std::mem::take(&mut self.voices);
        voices.retain_mut(|v| {
            // hanging in nothing, or at its end: gone
            let Some((a, b)) = self.through(v.to) else { return false };
            let skip = (((v.start - t) * rate).ceil().max(0.0) as usize).min(out.len());
            let (by, last) = (v.pace * v.clip.rate as f64 / rate, v.clip.samples.len() / 2);
            let n = out.len() as f32;
            for (i, o) in out.iter_mut().enumerate().skip(skip) {
                let (j, k) = (v.at as usize, v.at.fract() as f32);
                if j + 1 >= last {
                    return false;
                }
                let g = (a + (b - a) * i as f32 / n) / 32768.0;
                for (side, o) in o.iter_mut().enumerate() {
                    let (p, q) = (v.clip.samples[j * 2 + side] as f32, v.clip.samples[j * 2 + 2 + side] as f32);
                    *o += (p + (q - p) * k) * g;
                }
                v.at += by;
            }
            true
        });
        self.voices = voices;
    }
}
/// Loud parts bend instead of breaking.
fn soft(v: f32) -> f32 {
    let a = v.abs();
    if a <= 0.7 { v } else { v.signum() * (0.7 + 0.3 * ((a - 0.7) / 0.3).tanh()) }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn tone() -> Arc<Clip> {
        Arc::new(Clip { rate: 1000, samples: vec![16384; 2000] })
    }
    fn run(m: &mut Mixer, n: usize) -> Vec<[f32; 2]> {
        let mut out = vec![[0.0; 2]; n];
        m.mix(&mut out);
        out
    }
    #[test]
    fn a_recording_is_heard_and_ends() {
        let mut m = Mixer::new(1000.0);
        m.play(tone(), OUT, 0.5, 1.0, 0.0);
        let out = run(&mut m, 1600);
        assert_eq!(out[400], [0.0; 2]);
        assert!((out[600][0] - 0.5).abs() < 0.01);
        assert_eq!(out[1599], [0.0; 2]);
        assert_eq!(m.playing(), 0);
    }
    #[test]
    fn a_song_goes_on_where_it_stopped() {
        let mut m = Mixer::new(1000.0);
        m.play(tone(), OUT, 0.0, 1.0, 0.7);
        let out = run(&mut m, 500);
        assert!((out[200][0] - 0.5).abs() < 0.01);
        assert_eq!(out[400], [0.0; 2]);
    }
    #[test]
    fn volumes_multiply_down_to_the_end() {
        let mut m = Mixer::new(1000.0);
        m.volume(1, OUT);
        m.volume(2, 1);
        m.plan(1, 0.0, Plan::Set(0.5));
        m.plan(2, 0.0, Plan::Set(0.5));
        m.play(tone(), 2, 0.0, 1.0, 0.0);
        assert!((run(&mut m, 500)[499][0] - 0.125).abs() < 0.01);
        m.forget(2);
        assert_eq!(run(&mut m, 100)[99], [0.0; 2]);
    }
    #[test]
    fn a_ramp_is_half_way_at_half_time() {
        let mut v = Volume::new(OUT);
        v.plans = vec![(1.0, Plan::Set(0.0)), (3.0, Plan::Ramp(1.0)), (5.0, Plan::Toward(0.0, 1.0))];
        assert_eq!(v.at(0.5), 1.0);
        assert_eq!(v.at(1.0), 0.0);
        assert!((v.at(2.0) - 0.5).abs() < 1e-4);
        assert!((v.at(4.0) - 1.0).abs() < 1e-4);
        assert!((v.at(6.0) - (-1f32).exp()).abs() < 1e-3);
    }
    #[test]
    fn nothing_breaks_when_it_is_loud() {
        assert_eq!(soft(0.5), 0.5);
        assert!(soft(5.0) <= 1.0 && soft(-5.0) >= -1.0);
    }
}
