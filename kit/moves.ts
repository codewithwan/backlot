/** Plays the recorded movements of a model, one gliding into the next. */
import * as THREE from 'three'

type How = {
  /** Seconds in which the last one gives way. */ fade?: number
  pace?: number
  /** Plays once and stays at its end, or goes on with `then`. */ once?: boolean
  then?: string
}
export class Moves {
  private mixer: THREE.AnimationMixer
  private now: THREE.AnimationAction | null = null
  private next: { name: string; fade: number } | null = null
  /** Which one is playing. */
  playing = ''
  constructor(readonly object: THREE.Object3D) {
    this.mixer = new THREE.AnimationMixer(object)
    this.mixer.addEventListener('finished', () => {
      const n = this.next
      this.next = null
      if (n) this.play(n.name, { fade: n.fade })
    })
  }
  get names() {
    return this.object.animations.map((c) => c.name)
  }
  /** Again and again until something else is played. Asking for what is playing already changes only its pace. */
  play(name: string, { fade = 0.2, pace = 1, once = false, then }: How = {}) {
    if (name === this.playing && !once) return void this.now?.setEffectiveTimeScale(pace)
    const clip = this.object.animations.find((c) => c.name === name)
    if (!clip)
      throw new Error(`there is no movement "${name}": ${this.names.join(', ') || 'this model has none'}`)
    const a = this.mixer.clipAction(clip)
    a.reset()
      .setEffectiveTimeScale(pace)
      .setEffectiveWeight(1)
      .setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
    a.clampWhenFinished = once
    if (this.now && this.now !== a) {
      this.now.fadeOut(fade)
      a.fadeIn(fade)
    }
    a.play()
    this.now = a
    this.playing = name
    this.next = once && then ? { name: then, fade } : null
  }
  step(secs: number) {
    this.mixer.update(secs)
  }
}
