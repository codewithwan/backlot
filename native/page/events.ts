/** Listeners, and how a happening travels: down to the element it is about, and up again. */
export type Happening = {
  type: string
  bubbles?: boolean
  target: unknown
  currentTarget: unknown
  defaultPrevented: boolean
  [k: string]: unknown
}
export type Listener = ((e: Happening) => void) | { handleEvent: (e: Happening) => void }
type Kept = { f: Listener; catches: boolean; once: boolean }

export class Ears {
  private ears = new Map<string, Kept[]>()
  /** Who hears it next on the way up. */
  get above(): Ears | null {
    return null
  }
  addEventListener(type: string, f: Listener | null, how?: boolean | { capture?: boolean; once?: boolean }) {
    if (!f) return
    const catches = typeof how === 'object' ? !!how?.capture : !!how,
      list = this.ears.get(type) ?? []
    if (list.some((k) => k.f === f && k.catches === catches)) return
    this.ears.set(type, [...list, { f, catches, once: typeof how === 'object' && !!how?.once }])
  }
  removeEventListener(type: string, f: Listener | null, how?: boolean | { capture?: boolean }) {
    const catches = typeof how === 'object' ? !!how?.capture : !!how,
      list = this.ears.get(type)
    if (list)
      this.ears.set(
        type,
        list.filter((k) => k.f !== f || k.catches !== catches),
      )
  }
  hear(e: Happening, phase: 1 | 2 | 3, halted: () => boolean) {
    for (const k of this.ears.get(e.type) ?? []) {
      if ((phase === 1 && !k.catches) || (phase === 3 && k.catches)) continue
      if (k.once) this.removeEventListener(e.type, k.f, k.catches)
      e.currentTarget = this
      e.eventPhase = phase
      if (typeof k.f === 'function') k.f.call(this, e)
      else k.f.handleEvent(e)
      if (halted()) return
    }
  }
  /** Fills in what a happening has to have, and lets it travel. Says whether nobody stopped what usually follows. */
  dispatchEvent(given: Partial<Happening>): boolean {
    let stop = false,
      halt = false
    const e = given as Happening,
      way: Ears[] = []
    for (let q = this.above; q; q = q.above) way.push(q)
    Object.assign(e, {
      target: this,
      srcElement: this,
      defaultPrevented: false,
      cancelable: true,
      timeStamp: performance.now(),
      isTrusted: true,
      preventDefault: () => void (e.defaultPrevented = true),
      stopPropagation: () => void (stop = true),
      stopImmediatePropagation: () => void (stop = halt = true),
      composedPath: () => [this, ...way],
    })
    const halted = () => halt,
      go = globalThis as { event?: unknown },
      before = go.event
    go.event = e
    try {
      for (let i = way.length - 1; i >= 0 && !stop; i--) way[i].hear(e, 1, halted)
      if (!stop) this.hear(e, 2, halted)
      if (e.bubbles !== false) for (let i = 0; i < way.length && !stop; i++) way[i].hear(e, 3, halted)
    } finally {
      go.event = before
    }
    return !e.defaultPrevented
  }
}

/** The window: the last to hear anything. */
export const win = new Ears()
