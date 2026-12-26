/** Lens, for everybody who is not in a browser: pictures of anything in the Studio, frame by frame, with a verdict about its movement. */
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { type Project, BACKLOT } from '../build/project'
import { type Answer, type Deed, sh } from './deed'

const lens = (p: Project, ...words: string[]) =>
  sh([process.execPath, join(BACKLOT, 'lens/cli.ts'), ...words], p.root)
async function ask(p: Project, ...words: string[]): Promise<Answer> {
  const { out, err, code } = await lens(p, ...words),
    text = (out + (code ? err : '')).trim(),
    file = text.split('\n').findLast((l) => l.endsWith('.png'))
  const picture = file && resolve(p.root, file)
  return {
    text: text || 'nothing',
    picture: picture && existsSync(picture) ? picture : undefined,
    bad: code !== 0,
  }
}
/** A word may never be taken for an option. */
const id = (v: unknown) => {
  if ((v as string).startsWith('-')) throw new Error(`"${v}" is no name`)
  return v as string
}
const flag = (name: string, v: unknown) => (v === undefined ? [] : [`--${name}`, String(v)])

const things: Deed = {
  name: 'things',
  about:
    'Everything in the Studio that can be looked at: group, id, name and its moments. The ids are for `film` and `judge`.',
  asks: { word: { kind: 'string', about: 'Only those with this word.' } },
  ...{ does: 'reads', slow: true },
  run: (p, { word }) => ask(p, 'list', ...(word ? [id(word)] : [])),
}
const film: Deed = {
  name: 'film',
  about:
    'One picture with a thing at several moments in a row, the speed as a curve, and where its movement jumps, stops or shakes. The way to see an animation.',
  asks: {
    id: { kind: 'string', must: true, about: 'From `things`.' },
    moments: { kind: 'strings', about: 'Which of its moments, one row each.' },
    angles: {
      kind: 'strings',
      about: 'From where: front, half, side, back, other, above, below. One row each.',
    },
    from: { kind: 'number', about: 'Second to begin at.' },
    secs: { kind: 'number', about: 'How long, 3 without it.' },
    frames: { kind: 'number', about: 'How many pictures, 12 without it.' },
    real: { kind: 'boolean', about: 'In its world, and not by itself on a plain ground.' },
  },
  ...{ does: 'reads', slow: true },
  run: (p, q) =>
    ask(
      p,
      ...['film', id(q.id), ...flag('from', q.from), ...flag('secs', q.secs), ...flag('frames', q.frames)],
      ...((q.moments as string[]) ? ['--moments', (q.moments as string[]).join()] : []),
      ...((q.angles as string[]) ? ['--angles', (q.angles as string[]).join()] : []),
      ...(q.real ? ['--real'] : []),
    ),
}
const judge: Deed = {
  name: 'judge',
  about: 'Only the verdict about movement, for everything or for some, the worst first.',
  asks: { ids: { kind: 'strings', about: 'Ids or groups from `things`. Without it: all.' } },
  ...{ does: 'reads', slow: true },
  run: (p, { ids }) => ask(p, 'judge', ...((ids as string[]) ?? []).map(id)),
}
const sounds: Deed = {
  name: 'sounds',
  about: 'Length, loudness, clicks and silence of the sound files, as measured. Nobody listens here.',
  asks: { ids: { kind: 'strings', about: 'Only these. Without it: all.' } },
  ...{ does: 'reads', slow: true },
  run: (p, { ids }) => ask(p, 'sound', ...((ids as string[]) ?? []).map(id)),
}
export const LENS = [things, film, judge, sounds]
