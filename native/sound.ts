/** What the game asks of a browser's sound, on the mixer of our own engine (engine/src/sound). Only what kit/sound.ts uses, and a little more. */
import { native } from './engine'

const ears = native.sound
let next = 1

/** A number that can be moved over time: the volume of one knot in the tree. */
class Dial {
  constructor(
    private id: number,
    /** A pace is no volume: it is only kept until the recording starts. */ private kept:
      number | null = null,
  ) {}
  get value() {
    return this.kept ?? ears.value(this.id)
  }
  set value(v: number) {
    if (this.kept !== null) this.kept = v
    else ears.plan(this.id, 0, v, 0, 0)
  }
  setValueAtTime(v: number, at: number) {
    ears.plan(this.id, 0, v, at, 0)
  }
  linearRampToValueAtTime(v: number, at: number) {
    ears.plan(this.id, 1, v, at, 0)
  }
  setTargetAtTime(v: number, at: number, slow: number) {
    ears.plan(this.id, 2, v, at, slow)
  }
  cancelScheduledValues(from: number) {
    ears.cancel(this.id, from)
  }
}
/** 0 = the speaker. */
type Knot = { id: number }
class Volume implements Knot {
  id = next++
  gain = new Dial(this.id)
  // a compressor has these; our mixer bends loud parts by itself
  threshold = { value: 0 }
  ratio = { value: 0 }
  constructor() {
    ears.volume(this.id, this.id)
  }
  connect<T extends Knot>(to: T): T {
    ears.volume(this.id, to.id)
    return to
  }
  disconnect() {
    ears.forget(this.id)
  }
}
type Recording = { id: number; duration: number }
class Player {
  buffer: Recording | null = null
  playbackRate = new Dial(0, 1)
  private to: Knot | null = null
  connect<T extends Knot>(to: T): T {
    this.to = to
    return to
  }
  start(at = 0) {
    if (this.buffer && this.to) ears.play(this.buffer.id, this.to.id, at, this.playbackRate.value, 0)
  }
}
/** A long recording that can stop and go on, like the <audio> of a browser. */
class Reel implements Knot {
  id = 0
  private song = next++
  private out: Volume | null = null
  private from = 0
  private since = 0
  private to: Knot | null = null
  paused = true
  constructor(url: string) {
    ears.load(this.song, url.replace(/^\//, ''))
  }
  get duration() {
    return ears.secs(this.song)
  }
  /** 4 = it can be heard from beginning to end. */
  get readyState() {
    return this.duration > 0 ? 4 : 0
  }
  get currentTime() {
    return this.out ? Math.min(this.duration, this.from + ears.now() - this.since) : this.from
  }
  set currentTime(at: number) {
    this.from = at
    if (this.out) this.begin()
  }
  get ended() {
    return this.readyState === 4 && this.currentTime >= this.duration - 0.05
  }
  connect(to: Knot) {
    this.to = to
    return to
  }
  private begin() {
    this.out?.disconnect()
    this.out = new Volume()
    this.out.connect(this.to ?? { id: 0 })
    this.since = ears.now()
    ears.play(this.song, this.out.id, 0, 1, this.from)
  }
  async play() {
    this.paused = false
    const wait = () => {
      if (this.paused || this.out) return
      if (this.duration > 0) this.begin()
      else if (this.duration < 0) setTimeout(wait, 30)
    }
    wait()
  }
  pause() {
    this.from = this.currentTime
    this.paused = true
    this.out?.disconnect()
    this.out = null
  }
  /** Taking the address away is how a browser is told that a recording is no longer needed. */
  removeAttribute() {
    this.pause()
    ears.drop(this.song)
  }
}
class Context {
  state: 'running' | 'suspended' = 'running'
  destination: Knot = { id: 0 }
  get currentTime() {
    return ears.now()
  }
  createGain = () => new Volume()
  createDynamicsCompressor = () => new Volume()
  createBufferSource = () => new Player()
  createMediaElementSource = (reel: Reel) => reel
  suspend() {
    this.state = 'suspended'
    ears.pause(true)
  }
  resume() {
    this.state = 'running'
    ears.pause(false)
  }
  /** Read on a thread of its own, so we ask now and then whether it is done. */
  decodeAudioData(file: { path: string }): Promise<Recording> {
    const id = next++
    ears.load(id, file.path)
    return new Promise((done, no) => {
      const look = () => {
        const secs = ears.secs(id)
        if (secs < 0) setTimeout(look, 16)
        else if (secs > 0) done({ id, duration: secs })
        else no(new Error(`${file.path} is not a sound`))
      }
      look()
    })
  }
}
Object.assign(globalThis, {
  AudioContext: Context,
  Audio: Reel,
  // files are only ever asked for to be heard: the path is enough
  fetch: async (url: string) => ({ arrayBuffer: async () => ({ path: url.replace(/^\//, '') }) }),
})
