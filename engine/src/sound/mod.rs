//! The sound card, the recordings, and the door to both (`engine.sound`).
mod mixer;

use crate::files::Files;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use mixer::{Clip, Mixer, Plan};
use rquickjs::{Ctx, Function, Object};
use std::{
    collections::HashMap,
    rc::Rc,
    sync::{Arc, Mutex, MutexGuard, PoisonError, mpsc},
    thread,
    time::Instant,
};

type Clips = Arc<Mutex<HashMap<u32, Option<Arc<Clip>>>>>;
/// The sound card, when there is one. Without it everything goes on in silence.
pub struct Sound {
    pub mixer: Arc<Mutex<Mixer>>,
    stream: Option<cpal::Stream>,
    start: Instant,
    /// None = could not be read. Not there yet = still being read.
    clips: Clips,
    read: mpsc::Sender<(u32, Vec<u8>)>,
}
impl Sound {
    /// `on` = false: no card is asked for, such as while making a picture.
    pub fn new(on: bool) -> Self {
        let mixer = Arc::new(Mutex::new(Mixer::new(48000.0)));
        let stream = if on { open(&mixer).inspect_err(|e| println!("no sound: {e}")).ok() } else { None };
        let (read, jobs) = mpsc::channel::<(u32, Vec<u8>)>();
        let clips = Clips::default();
        let done = clips.clone();
        // one after the other, away from the picture
        thread::spawn(move || {
            for (id, mp3) in jobs {
                lock(&done).insert(id, decode(&mp3).map(Arc::new));
            }
        });
        Self { mixer, stream, start: Instant::now(), clips, read }
    }
    pub fn works(&self) -> bool {
        self.stream.is_some()
    }
    pub fn lock(&self) -> MutexGuard<'_, Mixer> {
        lock(&self.mixer)
    }
    pub fn now(&self) -> f64 {
        if self.works() { self.lock().now() } else { self.start.elapsed().as_secs_f64() }
    }
}
fn open(mixer: &Arc<Mutex<Mixer>>) -> Result<cpal::Stream, String> {
    let device = cpal::default_host().default_output_device().ok_or("no speaker")?;
    let like = device.default_output_config().map_err(|e| e.to_string())?;
    let config: cpal::StreamConfig = like.config();
    let sides = config.channels as usize;
    mixer.lock().map_err(|e| e.to_string())?.rate = config.sample_rate as f64;
    let (m, mut pairs) = (mixer.clone(), vec![]);
    let fill = move |out: &mut [f32], _: &cpal::OutputCallbackInfo| {
        pairs.resize(out.len() / sides, [0f32; 2]);
        lock(&m).mix(&mut pairs);
        for (o, p) in out.chunks_mut(sides).zip(&pairs) {
            match o {
                [one] => *one = (p[0] + p[1]) / 2.0,
                [l, r, rest @ ..] => {
                    (*l, *r) = (p[0], p[1]);
                    rest.fill(0.0);
                }
                [] => {}
            }
        }
    };
    let stream = device.build_output_stream(config, fill, |e| println!("sound: {e}"), None).map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    Ok(stream)
}


fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(PoisonError::into_inner)
}
fn decode(mp3: &[u8]) -> Option<Clip> {
    let d = nanomp3::decode_all::<i16>(mp3);
    let samples = match d.channels? {
        nanomp3::Channels::Stereo => d.samples,
        _ => d.samples.iter().flat_map(|&s| [s, s]).collect(),
    };
    Some(Clip { rate: d.sample_rate, samples })
}
/// `engine.sound`: see game/native/sound.ts for what the game makes of it.
pub fn door<'js>(ctx: &Ctx<'js>, engine: &Object<'js>, files: &Rc<Files>, sound: &Rc<Sound>) -> rquickjs::Result<()> {
    let e = Object::new(ctx.clone())?;
    e.set("works", sound.works())?;
    let s = sound.clone();
    e.set("now", Function::new(ctx.clone(), move || s.now())?)?;
    let (s, f) = (sound.clone(), files.clone());
    let load = move |id: u32, path: String| match f.asset(&path).filter(|_| s.works()) {
        Some(mp3) => drop(s.read.send((id, mp3))),
        None => drop(lock(&s.clips).insert(id, None)),
    };
    e.set("load", Function::new(ctx.clone(), load)?)?;
    let s = sound.clone();
    // how long it is; 0 = could not be read, -1 = not yet
    let secs = move |id: u32| lock(&s.clips).get(&id).map_or(-1.0, |c| c.as_ref().map_or(0.0, |c| c.secs()));
    e.set("secs", Function::new(ctx.clone(), secs)?)?;
    let s = sound.clone();
    // a song takes much room: it goes when nobody will ask for it again
    e.set("drop", Function::new(ctx.clone(), move |id: u32| drop(lock(&s.clips).remove(&id)))?)?;
    let s = sound.clone();
    e.set("volume", Function::new(ctx.clone(), move |id: u32, to: u32| s.lock().volume(id, to))?)?;
    let s = sound.clone();
    e.set("forget", Function::new(ctx.clone(), move |id: u32| s.lock().forget(id))?)?;
    let s = sound.clone();
    // 0 = there at once, 1 = straight there, 2 = closer and closer
    let plan = move |id: u32, kind: u32, value: f64, when: f64, slow: f64| {
        let v = value as f32;
        s.lock().plan(id, when, [Plan::Set(v), Plan::Ramp(v), Plan::Toward(v, slow as f32)][kind.min(2) as usize]);
    };
    e.set("plan", Function::new(ctx.clone(), plan)?)?;
    let s = sound.clone();
    e.set("cancel", Function::new(ctx.clone(), move |id: u32, from: f64| s.lock().cancel(id, from))?)?;
    let s = sound.clone();
    e.set("value", Function::new(ctx.clone(), move |id: u32| s.lock().value(id))?)?;
    let s = sound.clone();
    let play = move |clip: u32, to: u32, when: f64, pace: f64, from: f64| {
        if let Some(Some(c)) = lock(&s.clips).get(&clip) {
            s.lock().play(c.clone(), to, when, pace, from);
        }
    };
    e.set("play", Function::new(ctx.clone(), play)?)?;
    let s = sound.clone();
    e.set("pause", Function::new(ctx.clone(), move |on: bool| s.lock().paused = on)?)?;
    let s = sound.clone();
    e.set("playing", Function::new(ctx.clone(), move || s.lock().playing())?)?;
    engine.set("sound", e)
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Two seconds of nothing, as every encoder would write it: a head, and a frame full of zeros.
    #[test]
    fn an_mp3_is_read_and_anything_else_is_not() {
        let mut frame = vec![0xff, 0xfb, 0x90, 0x64];
        frame.resize(417, 0);
        let c = decode(&frame.repeat(76)).unwrap();
        assert_eq!((c.rate, c.samples.len() % 2), (44100, 0));
        assert!((1.5..2.5).contains(&c.secs()), "{}", c.secs());
        assert!(decode(b"this is no sound").is_none());
    }
}
