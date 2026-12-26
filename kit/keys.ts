/** What is held down, for games that ask every picture. Names are those of the place on the keyboard: KeyW, ArrowUp, Space, ShiftLeft. */
export class Keys {
  private down = new Set<string>()
  private fresh = new Set<string>()
  private on = (e: KeyboardEvent) => {
    if (e.type === 'keyup') return void this.down.delete(e.code)
    if (!e.repeat) this.fresh.add(e.code)
    this.down.add(e.code)
  }
  private away = () => this.down.clear()
  constructor() {
    addEventListener('keydown', this.on)
    addEventListener('keyup', this.on)
    addEventListener('blur', this.away)
  }
  held = (...codes: string[]) => codes.some((c) => this.down.has(c))
  /** Pressed since the last `next`. */
  hit = (...codes: string[]) => codes.some((c) => this.fresh.has(c))
  /** Left and right, forwards and back, each -1 to 1 and never faster across. */
  way() {
    const x = +this.held('KeyD', 'ArrowRight') - +this.held('KeyA', 'ArrowLeft'),
      y = +this.held('KeyW', 'ArrowUp') - +this.held('KeyS', 'ArrowDown'),
      l = Math.hypot(x, y) || 1
    return { x: x / l, y: y / l }
  }
  /** At the end of every step. */
  next = () => this.fresh.clear()
  drop() {
    removeEventListener('keydown', this.on)
    removeEventListener('keyup', this.on)
    removeEventListener('blur', this.away)
  }
}
