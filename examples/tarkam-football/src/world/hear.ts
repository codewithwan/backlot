/** What one hears, and when. The sounds themselves are made by tools/sfx.ts out of tools/sfx.json; how loud each is stands in src/values.json. */
import { sound } from 'backlot'
import type { News } from '../match/match'
import values from '../values.json'
import type { Mood } from './weather'

type Name = keyof typeof values.sound
const at = (n: string) => `/assets/sounds/${n}.mp3`,
  last = new Map<string, number>()
let on = false
/** Once, and never quite the same: each time a little higher or lower. `gap` = not again before so many seconds. */
export function hear(n: Name, hard = 1, gap = 0.06) {
  if (!on) return
  const now = performance.now() / 1000
  if (now - (last.get(n) ?? -9) < gap) return
  last.set(n, now)
  sound.play(at(n), { volume: Math.min(1, values.sound[n] * (0.35 + 0.65 * Math.min(1, hard))), pace: 0.94 + Math.random() * 0.12 })
}
type Loop = ReturnType<typeof sound.loop>
const beds: Partial<Record<Name, Loop>> = {},
  playing = new Set<Name>(),
  bed = (n: Name) => (beds[n] ??= sound.loop(at(n), values.sound[n]))
/** What goes on in the background: the village, and rain or crickets over it. */
export function around(mood: Mood) {
  if (!on) return
  const want = new Set<Name>(mood === 'rain' ? ['rain'] : mood === 'dusk' ? ['crickets'] : ['village'])
  for (const n of [...playing]) if (!want.has(n)) (playing.delete(n), bed(n).stop(1.5))
  for (const n of want) if (!playing.has(n)) (playing.add(n), bed(n).play(2))
}
/** A browser is silent until somebody has pressed something: this is called then. */
export function open(mood: Mood) {
  if (on) return
  on = true
  sound.wake()
  for (const n of Object.keys(values.sound)) void sound.ready(at(n)).catch(() => {})
  around(mood)
}
/** What happens in a match, and what it sounds like. */
export function match(n: News, wet: boolean) {
  const hard = 'hard' in n ? n.hard : 1
  if (n.what === 'kick') hear(hard > 0.72 ? 'kick-hard' : 'kick', 0.4 + hard * 0.6)
  else if (n.what === 'pass') hear('pass', 0.5 + hard)
  else if (n.what === 'bounce') hear(wet ? 'splash' : 'bounce', hard * 1.4, 0.12)
  else if (n.what === 'tamed') hear('pass', 0.7)
  else if (n.what === 'tackle') hear('tackle', hard)
  else if (n.what === 'bump') hear('bump', hard)
  else if (n.what === 'slip') hear('fall')
  else if (n.what === 'save') {
    hear('catch')
    if (hard > 0.5) hear('groan', 0.8, 2)
  } else if (n.what === 'post') {
    hear('post')
    hear('groan', 1, 2)
  } else if (n.what === 'tyre') hear('tyre', hard, 0.2)
  else if (n.what === 'skill') hear('dribble', 0.8)
  else if (n.what === 'trick') hear('clap', 0.7, 6)
  else if (n.what === 'overhead') {
    hear('overhead')
    hear('clap', 1, 3)
  } else if (n.what === 'special') hear('special')
  else if (n.what === 'goal') {
    hear('net')
    hear('cheer', 1, 3)
  } else if (n.what === 'whistle' || n.what === 'offside' || n.what === 'golden') hear('whistle')
  else if (n.what === 'end') {
    hear('whistle-end')
    hear('cheer', 0.8, 3)
  } else if (n.what === 'back') hear('pass', 0.6)
}
