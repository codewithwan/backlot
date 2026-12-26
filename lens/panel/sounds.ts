/** Every sound file with its wave, how loud it is and what is wrong with it. A press on the wave plays it. */
import type { Door } from '../page'
import type { SoundFile, Target } from '../target'
import { badge, button, code, el, inspector, keyHint, note, row, ways } from '../ui/parts'
import { keys } from '../ui/keys'
import { type Item, type List, list } from '../ui/list'
import { type Shell, shell } from '../ui/shell'
import type { Options } from './panel'

type Heard = Awaited<ReturnType<Door['hear']>>
function wave(h: Heard | null | undefined, name: string, play: () => void) {
  const b = button('', play)
  b.className = 'lu-btn lens-wave'
  b.setAttribute('aria-label', `Play ${name}`)
  for (const v of h?.wave ?? []) {
    const bar = el('i')
    bar.style.height = `${Math.max(4, v * 100)}%`
    b.append(bar)
  }
  return b
}
const facts = (h: Heard) => [
  row('Length', `${h.secs.toFixed(2)} s`),
  row('Loud', `${h.loud.toFixed(1)} dB`),
  row('Loudest moment', `${h.peak.toFixed(1)} dB`),
  row('Pitch', `${h.bright} Hz`),
  row('Silence before', `${h.late.toFixed(2)} s`),
  row('Silence after', `${h.tail.toFixed(2)} s`),
]
/** One player for the whole room: a second sound ends the first. */
function player() {
  let playing: HTMLAudioElement | null = null
  return {
    play(q: SoundFile) {
      const same = playing?.dataset.id === q.id && !playing.paused
      playing?.pause()
      if (same) return
      playing = new Audio(q.url)
      playing.dataset.id = q.id
      void playing.play()
    },
    stop: () => playing?.pause(),
  }
}
const PAGES = [
  ['films', 'Films'],
  ['sounds', 'Sound files'],
] as const
/** The right side for one file. Before it has been listened to there is not much to say. */
const inspect = (q: SoundFile, h: Heard | null | undefined, play: () => void) =>
  inspector({
    what: { inside: [row('Id', q.id), row('Group', q.group), code(`backlot lens sound ${q.id}`)] },
    sound: { inside: [wave(h, q.name, play)] },
    ...(h && {
      numbers: { inside: facts(h) },
      checks: {
        count: h.faults.length || 'Right',
        bad: h.faults.length > 0,
        inside: h.faults.length ? h.faults.map(note) : [note('Nothing is wrong with it.')],
      },
    }),
  })
class Sounds {
  private heard = new Map<string, Heard | null>()
  private lines = new Map<string, HTMLElement>()
  private player = player()
  private things: List
  private shown: Item[] = []
  private now: SoundFile
  private open = true
  private end: () => void
  constructor(
    private room: Shell,
    private door: Door,
    private all: readonly SoundFile[],
    private other?: Options['other'],
  ) {
    this.now = all[0]
    this.things = list(room.left, { name: 'sounds', search: 'Search', on: (id) => this.choose(id) })
    this.shown = this.items()
    const page = el('div', 'lu lu-page lens-sounds')
    page.append(...all.map((q) => this.line(q)))
    room.view.append(page)
    room.foot.remove()
    room.status.append(
      el('i', 'lu-gap'),
      el('span', '', '', [keyHint('↑↓'), document.createTextNode(' choose and hear')]),
    )
    this.end = keys(() => ({
      ArrowUp: () => this.things.move(-1),
      ArrowDown: () => this.things.move(1),
      '/': () => this.things.search(),
      ' ': () => this.player.play(this.now),
    }))
    this.choose(this.now.id, false)
    void this.listen()
  }
  private items = (): Item[] =>
    this.all.map((q) => {
      const n = this.heard.get(q.id)?.faults.length ?? 0
      return { ...q, ...(n && { note: String(n), bad: true }) }
    })
  private line(q: SoundFile) {
    const h = this.heard.get(q.id),
      d = el('div', `lens-sound${q === this.now ? ' is-on' : ''}`, '', [
        el('span', '', q.name),
        wave(h, q.name, () => this.choose(q.id)),
        el('span', '', h ? `${h.secs.toFixed(2)} s, ${h.loud.toFixed(0)} dB, ${h.bright} Hz` : ''),
        el('em', '', h === null ? 'cannot be read' : (h?.faults.join(', ') ?? '')),
      ])
    this.lines.get(q.id)?.replaceWith(d)
    this.lines.set(q.id, d)
    return d
  }
  private inspect = () =>
    this.room.right.replaceChildren(
      ...inspect(this.now, this.heard.get(this.now.id), () => this.player.play(this.now)),
    )
  private choose(id: string, sounding = true) {
    this.now = this.all.find((q) => q.id === id) ?? this.now
    for (const [k, l] of this.lines) l.classList.toggle('is-on', k === this.now.id)
    this.lines.get(this.now.id)?.scrollIntoView({ block: 'nearest' })
    this.things.set(this.shown, this.now.id)
    const { other } = this
    this.room.says(
      el('h2', '', this.now.name),
      badge(this.now.group),
      el('i', 'lu-gap'),
      ...(other ? [ways(other, () => other.go('', ''))] : []),
    )
    this.inspect()
    if (sounding) this.player.play(this.now)
  }
  /** One after the other, so that the page stays awake. */
  private async listen() {
    for (const q of this.all) {
      const h = await this.door.hear(q.id).catch(() => null)
      if (!this.open) return
      this.heard.set(q.id, h)
      this.line(q)
      if (q === this.now) this.inspect()
    }
    this.shown = this.items()
    this.things.set(this.shown, this.now.id)
  }
  close() {
    this.open = false
    this.player.stop()
    this.end()
    this.room.close()
  }
}
export function soundRoom(
  root: HTMLElement,
  target: Target,
  door: Door,
  { top, room, other }: Options,
  films: () => void,
) {
  const go = (id: string) => {
    if (id === 'films') films()
  }
  return new Sounds(
    shell(root, room ?? 'lens', {
      project: target.project,
      ...top,
      pages: top?.pages ?? { now: 'sounds', list: PAGES, go },
    }),
    door,
    door.sounds(),
    other,
  )
}
