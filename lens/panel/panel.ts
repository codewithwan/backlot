/** The panel for people: choose something, watch it, and see its film and what is wrong with its motion. It only shows, it never changes
    the project. No framework, so that it fits into any page. The look comes from ../ui. */
import type { Door } from '../page'
import { type Film, film } from '../run'
import { ANGLES, anglesOf, FRONT, type Look, type Subject, type Target } from '../target'
import { inspector, badge, button, chips, el, keyHint, ways } from '../ui/parts'
import { keys } from '../ui/keys'
import { list } from '../ui/list'
import { shell, type Top } from '../ui/shell'
import { ink } from './curve'
import { type Asked, inspect, lengthOf, verdict } from './inspect'
import { soundRoom } from './sounds'
import { timeline } from './timeline'
import { turn } from './turn'

export type Options = {
  /** The rooms and pages of the project, when this is a part of one of them. Then the films and the sound files are no pages of their own. */
  top?: Pick<Top, 'rooms' | 'leave' | 'pages'>
  /** The name its open and shut sides are remembered by. */
  room?: string
  /** Begin with the sound files instead of the films. */
  sounds?: boolean
  /** What to begin with. */
  first?: { id: string; moment?: string }
  /** Told whenever something else is chosen. */
  chosen?: (id: string, moment: string) => void
  /** The same thing seen in another way, one press away; `here` is what this way is called. */
  other?: { name: string; here: string; key: string; go: (id: string, moment: string) => void }
}
const SPEEDS = [
  [0.1, '1/10'],
  [0.25, '1/4'],
  [0.5, '1/2'],
  [1, '1'],
] as const
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
class Films {
  private look: Look = { ...FRONT, ...ANGLES.half }
  private asked: Asked = { frames: 24, secs: null }
  private subject: Subject
  private moment = ''
  private film: Film | null = null
  private playing = true
  private busy = false
  /** Something else was chosen while a film was being taken. */
  private again = false
  private speed = 1
  /** Which picture of the film stands still in the view, -1 = it runs. */
  private shown = -1
  private still = el('canvas', 'lens-still')
  private time = timeline((i) => this.show(i))
  private room: ReturnType<typeof shell>
  private things: ReturnType<typeof list>
  private ends: (() => void)[]
  constructor(
    root: HTMLElement,
    private target: Target,
    private options: Options,
    sounds: () => void,
  ) {
    const all = target.subjects(),
      { first, top } = options
    this.subject = all.find((q) => q.id === first?.id) ?? all[0]
    this.moment = first?.moment || (this.subject.moments?.[0]?.[0] ?? '')
    this.room = shell(root, options.room ?? 'lens', {
      project: target.project,
      ...top,
      pages: top?.pages ?? {
        now: 'films',
        list: [['films', 'Films'], ...(target.sounds ? [['sounds', 'Sound files'] as const] : [])],
        go: (id) => id === 'sounds' && sounds(),
      },
    })
    const { view, main, foot, left, status } = this.room
    view.classList.add('is-turned')
    view.append(target.canvas, this.still)
    main.insertBefore(this.time.box, foot)
    this.things = list(left, {
      name: 'things',
      search: 'Search',
      on: (id) => void this.choose(id),
      shut: (g) => g !== this.subject.group,
    })
    status.append(
      el('i', 'lu-gap'),
      ...this.hints().map(([k, says]) =>
        el('span', '', '', [keyHint(k), document.createTextNode(` ${says}`)]),
      ),
    )
    this.ends = [this.run(), keys(() => this.keys())]
    void this.record()
  }
  private hints() {
    const { other } = this.options
    return [
      ['↑↓', 'choose'],
      ['/', 'search'],
      ['Space', 'play'],
      ['←→', 'one frame'],
      ...(other ? [[other.key.toUpperCase(), other.name.toLowerCase()]] : []),
    ]
  }
  private keys() {
    const { other } = this.options,
      step = (by: number) => {
        const n = this.film?.frames.length ?? 1
        this.show(this.shown < 0 ? (by > 0 ? 0 : n - 1) : (this.shown + by + n) % n)
      }
    return {
      ArrowUp: () => this.things.move(-1),
      ArrowDown: () => this.things.move(1),
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      '/': () => this.things.search(),
      ' ': () => this.play(this.shown >= 0 || !this.playing),
      ...(other && { [other.key]: () => other.go(this.subject.id, this.moment) }),
    }
  }
  /** Keeps it going, and the picture as large as there is room. */
  private run() {
    const turned = turn(this.room.view, this.look),
      watch = new ResizeObserver(() => {
        if (this.busy || !this.film) return
        this.size()
        this.time.redraw()
      })
    watch.observe(this.room.view)
    let id = 0,
      last = 0
    const beat = (t: number) => {
      id = requestAnimationFrame(beat)
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      if (!this.busy && this.film && this.shown < 0)
        this.target.step(this.playing ? dt * this.speed : 0, this.look)
    }
    id = requestAnimationFrame(beat)
    return () => {
      cancelAnimationFrame(id)
      watch.disconnect()
      turned()
    }
  }
  private size() {
    const r = this.room.view.getBoundingClientRect(),
      k = Math.min(2, window.devicePixelRatio || 1)
    this.target.resize(Math.max(2, Math.round(r.width * k)), Math.max(2, Math.round(r.height * k)))
  }
  private async choose(id: string, moment?: string) {
    const q = this.target.subjects().find((s) => s.id === id)
    if (!q) return
    this.subject = q
    this.moment = moment ?? q.moments?.[0]?.[0] ?? ''
    await this.record()
  }
  /** Films it once in exact steps, then lets it run again. */
  private async record() {
    const { room, target } = this
    this.again = true
    this.head()
    if (this.busy) return
    this.busy = true
    room.app.classList.add('is-busy')
    try {
      while (this.again) {
        this.again = false
        // the page draws what was chosen before the work begins
        await wait(30)
        const { subject: q, moment, look, asked } = this
        this.film = await film(target, {
          ...{ id: q.id, moment, look, frames: asked.frames, secs: lengthOf(q, asked) },
          ...{ width: 640, height: 426 },
        })
      }
    } finally {
      this.busy = false
      room.app.classList.remove('is-busy')
    }
    this.time.put(this.film!)
    this.show(-1)
    this.head()
    this.inspect()
    this.size()
    await target.open(this.subject.id, this.moment)
    this.options.chosen?.(this.subject.id, this.moment)
  }
  /** The name and the way to the other room, above the picture; the controls below it. */
  private head() {
    const { subject: q, moment, film: f, options, target } = this,
      { other } = options,
      done = !this.again && f?.id === q.id && f.moment === moment
    this.things.set(target.subjects(), q.id)
    this.room.says(
      el('h2', '', q.name),
      badge(moment ? (q.moments?.find(([k]) => k === moment)?.[1] ?? moment) : q.group),
      ...(done ? [verdict(f)] : []),
      el('i', 'lu-gap'),
      ...(other ? [ways(other, () => other.go(q.id, this.moment))] : []),
    )
    this.tools()
  }
  private inspect() {
    const { room, target, subject, film: f, look, asked } = this,
      again = <T extends object>(to: T) => {
        return (p: Partial<T>) => {
          Object.assign(to, p)
          void this.record()
        }
      }
    room.right.replaceChildren(
      ...inspector(
        inspect(
          target.subjects(),
          subject,
          f!,
          { look, asked, colour: ink(room.right, 'accent') },
          {
            choose: (id, moment) => void this.choose(id, moment),
            show: (i) => this.show(i),
            look: again(look),
            ask: again(asked),
          },
        ),
      ),
    )
  }
  private show(i: number) {
    const { still } = this,
      f = this.film?.frames[i]
    this.shown = f ? i : -1
    this.time.at(this.shown)
    still.style.display = f ? '' : 'none'
    this.tools()
    if (!f) return
    still.width = f.picture.width
    still.height = f.picture.height
    still.getContext('2d')!.drawImage(f.picture, 0, 0)
  }
  private play(on: boolean, speed = this.speed) {
    this.playing = on
    this.speed = speed
    this.show(-1)
  }
  private tools() {
    const { playing, speed, look, target, subject, shown } = this,
      runs = playing && shown < 0,
      { ArrowLeft: back, ArrowRight: on } = this.keys() as Record<string, () => void>,
      angles = anglesOf(subject)
    this.room.foot.replaceChildren(
      el('div', '', '', [
        button('', () => this.play(!runs), {
          sign: runs ? 'pause' : 'play',
          tip: runs ? 'Pause' : 'Play',
        }),
        button('', back, { sign: 'back', kind: 'quiet', tip: 'One frame back' }),
        button('', on, { sign: 'on', kind: 'quiet', tip: 'One frame on' }),
      ]),
      chips(SPEEDS, speed, (v) => this.play(true, v), true),
      chips(
        Object.keys(angles).map((k) => [k, k[0].toUpperCase() + k.slice(1)] as const),
        Object.keys(angles).find((k) => angles[k].yaw === look.yaw && angles[k].pitch === look.pitch) ?? null,
        (k) => {
          Object.assign(look, angles[k])
          void this.record()
        },
        true,
      ),
    )
    if (!playing && shown < 0) target.step(0, look)
  }
  close() {
    for (const end of this.ends) end()
    this.room.close()
  }
}
/** Puts it on the page. Gives back what takes it away again. */
export function panel(root: HTMLElement, target: Target, door: Door, options: Options = {}) {
  let now: { close: () => void } | null = null
  const films = () => {
      now?.close()
      now = new Films(root, target, options, sounds)
    },
    sounds = () => {
      now?.close()
      now = soundRoom(root, target, door, options, films)
    }
  if (options.sounds) sounds()
  else films()
  return () => now?.close()
}
