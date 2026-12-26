/** The right side of a film, in the groups that every panel has. */
import { WORDS } from '../measure/motion'
import type { Film } from '../run'
import type { Look, Subject } from '../target'
import type { Groups } from '../ui/groups'
import { badge, button, chips, code, el, note, number, row, sub, toggle } from '../ui/parts'
import { drawLine } from './curve'
import { nearest } from './timeline'

/** What can be asked of a film, and what the inspector can do. */
export type Asked = { frames: number; secs: number | null }
export type Doing = {
  choose: (id: string, moment?: string) => void
  show: (i: number) => void
  look: (p: Partial<Look>) => void
  ask: (p: Partial<Asked>) => void
}
const percent = (v: number) => `${Math.round(v * 100)} %`
export const lengthOf = (q: Subject, a: Asked) => a.secs ?? Math.min(8, q.secs ?? 4)
/** Above the picture, in a word. */
export const verdict = (f: Film) => {
  const n = f.motion?.faults.length ?? 0
  return n ? badge(`${n} to look at`, 'bad') : badge('Moves well', 'good')
}
/** Every fault can be pressed: the film goes to that picture. */
const faults = (f: Film, show: Doing['show']) =>
  (f.motion?.faults ?? []).map((x) => {
    const b = button('', () => show(nearest(f, x.t)))
    b.className = 'lu-btn is-bad lens-fault'
    b.setAttribute('aria-label', `Go to ${x.t.toFixed(2)} s`)
    b.append(
      el('b', '', `${x.t.toFixed(2)} s`),
      el('span', '', WORDS[x.kind]),
      el('small', '', x.name.split('/').slice(-2).join('/')),
    )
    return b
  })
function signals(f: Film, colour: string) {
  return Object.entries(f.signals)
    .filter(([, l]) => l.some((v) => Math.abs(v - l[0]) > 0.001))
    .map(([k, l]) => {
      const c = el('canvas', 'lens-signal')
      drawLine(l, c, colour)
      return row(k, c)
    })
}
/** The others it can be, and its moments: those that there are. */
const choices = (all: readonly Subject[], q: Subject, moment: string, { choose }: Doing): Groups<Node[]> => {
  const kin = q.of ? all.filter((s) => s.of === q.of) : [],
    names = kin.map((s) => [s.id, s.short ?? s.name] as const)
  return {
    ...(kin.length > 1 && {
      variants: { count: kin.length, inside: [chips(names, q.id, (id) => choose(id))] },
    }),
    ...(q.moments?.length && {
      moments: {
        count: q.moments.length,
        inside: [chips(q.moments, moment, (to) => choose(q.id, to))],
      },
    }),
  }
}
function numbers(f: Film, colour: string) {
  const lines = signals(f, colour)
  return [
    row('Fills the picture', percent(f.fills.share)),
    row('Bright', percent(f.tone.light)),
    row('Colour', percent(f.tone.strong)),
    ...Object.entries(f.counts).map(([k, l]) =>
      row(k[0].toUpperCase() + k.slice(1), Math.max(...l).toLocaleString('en')),
    ),
    ...(lines.length ? [sub('Over the film'), ...lines] : []),
  ]
}
type With = { look: Look; asked: Asked; colour: string }
export function inspect(
  all: readonly Subject[],
  q: Subject,
  f: Film,
  { look, asked, colour }: With,
  to: Doing,
): Groups<Node[]> {
  const m = f.motion,
    n = m?.faults.length ?? 0
  return {
    what: { inside: [row('Id', q.id), row('Group', q.group)] },
    ...choices(all, q, f.moment, to),
    motion: {
      inside: [
        number('Seconds', lengthOf(q, asked), (secs) => to.ask({ secs }), 0.5, 0.5),
        number('Pictures', asked.frames, (frames) => to.ask({ frames }), 6, 2),
        ...(m ? [row('In motion', percent(m.alive))] : []),
      ],
    },
    light: { inside: [toggle('By itself, on plain ground', look.whole, (whole) => to.look({ whole }))] },
    numbers: { inside: numbers(f, colour) },
    checks: {
      count: n || 'Right',
      bad: n > 0,
      inside: [
        ...(m ? [row('Smooth', `${m.score} of 100`)] : [note('Nothing here says where its parts are.')]),
        ...faults(f, to.show),
        ...(f.fills.cut ? [note('It sticks out of the picture.')] : []),
        code(`backlot lens film ${q.id}${f.moment ? ` --moments ${f.moment}` : ''}`),
      ],
    },
  }
}
