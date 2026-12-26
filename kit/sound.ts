/** Short sounds and long ones, the same in the browser and in the engine. A browser stays silent until somebody has pressed something: call
    `wake` then. */
let air: AudioContext | null = null,
  all: GainNode | null = null,
  loud = 1
const kept = new Map<string, Promise<AudioBuffer>>()

function room() {
  if (!air) {
    air = new AudioContext()
    all = air.createGain()
    all.gain.value = loud
    all.connect(air.destination)
  }
  return { air, all: all! }
}
export function wake() {
  const { air } = room()
  if (air.state === 'suspended') void air.resume()
}
/** 0 to 1, for everything. */
export function volume(v: number) {
  loud = v
  if (all && air) all.gain.setTargetAtTime(v, air.currentTime, 0.05)
}
/** Reads it before it is needed. */
export function ready(url: string) {
  let b = kept.get(url)
  if (!b) {
    b = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((a) => room().air.decodeAudioData(a))
    b.catch((e) => console.warn(`${url} cannot be heard: ${e}`))
    kept.set(url, b)
  }
  return b
}
/** Plays it once. `pace` 1 = as it was recorded. */
export function play(url: string, { volume = 1, pace = 1 } = {}) {
  ready(url).then(
    (b) => {
      const { air, all } = room(),
        s = air.createBufferSource(),
        g = air.createGain()
      g.gain.value = volume
      s.buffer = b
      s.playbackRate.value = pace
      s.connect(g).connect(all)
      s.start()
    },
    () => {},
  )
}
/** Something that goes on: music, wind. Fades in and out. */
export function loop(url: string, volume = 1) {
  const { air, all } = room(),
    reel = new Audio(url),
    g = air.createGain()
  g.gain.value = 0
  air.createMediaElementSource(reel).connect(g)
  g.connect(all)
  // the engine has no `loop` of its own
  const again = setInterval(() => {
    if (!reel.paused && reel.ended) {
      reel.currentTime = 0
      void reel.play().catch(() => {})
    }
  }, 250)
  return {
    play(secs = 1) {
      void reel.play().catch(() => {})
      g.gain.setTargetAtTime(volume, air.currentTime, secs / 3)
    },
    stop(secs = 1) {
      g.gain.setTargetAtTime(0, air.currentTime, secs / 3)
      setTimeout(() => reel.pause(), secs * 1500)
    },
    drop() {
      clearInterval(again)
      reel.pause()
      reel.removeAttribute('src')
      g.disconnect()
    },
  }
}
