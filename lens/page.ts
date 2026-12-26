/** The door of the page for a machine: `window.__lens`. Everything the command line does goes through these few calls. */
import { apart } from './measure/picture'
import { bars, hear } from './measure/sound'
import { type Ask, film, said, sheet } from './run'
import { ANGLES, type Look, type Target } from './target'

const toBase64 = (c: HTMLCanvasElement) => c.toDataURL('image/png').split(',')[1]
const pictureOf = (png: string) =>
  new Promise<HTMLImageElement>((done, no) => {
    const i = new Image()
    i.onload = () => done(i)
    i.onerror = () => no(new Error('not a picture'))
    i.src = `data:image/png;base64,${png}`
  })
/** One sound file, as bare samples of all its channels together. */
async function samples(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await r.arrayBuffer()),
    x = new Float32Array(b.length)
  for (let c = 0; c < b.numberOfChannels; c++)
    b.getChannelData(c).forEach((v, i) => (x[i] += v / b.numberOfChannels))
  return { x, rate: b.sampleRate }
}
/** Then above, now below, and in the third row only what is different. */
async function beside(then: string, now: string) {
  const l = await Promise.all([then, now].map(pictureOf)),
    w = Math.max(...l.map((i) => i.width)),
    h = Math.max(...l.map((i) => i.height)),
    c = document.createElement('canvas'),
    g = c.getContext('2d', { willReadFrequently: true })!
  c.width = w
  c.height = h * 3
  l.forEach((i, k) => g.drawImage(i, 0, k * h))
  const [a, b] = [0, 1].map((k) => g.getImageData(0, k * h, w, h)),
    out = g.createImageData(w, h)
  for (let i = 0; i < a.data.length; i += 4) {
    const d =
      Math.abs(a.data[i] - b.data[i]) +
      Math.abs(a.data[i + 1] - b.data[i + 1]) +
      Math.abs(a.data[i + 2] - b.data[i + 2])
    out.data.set(
      d > 26 ? [255, 90, 70, 255] : [b.data[i] >> 2, b.data[i + 1] >> 2, b.data[i + 2] >> 2, 255],
      i,
    )
  }
  g.putImageData(out, 0, h * 2)
  return { png: toBase64(c), changed: apart(a.data, b.data) }
}
export type Door = ReturnType<typeof door>
export function door(target: Target) {
  /** One film per angle and moment, all on one sheet. */
  const strip = async (ask: Ask & { angles?: string[]; moments?: string[]; cols?: number }) => {
    const all: { name: string; film: Awaited<ReturnType<typeof film>> }[] = []
    const odd = ask.angles?.find((a) => !ANGLES[a])
    if (odd) throw new Error(`no angle "${odd}": ${Object.keys(ANGLES).join(', ')}`)
    for (const moment of ask.moments?.length ? ask.moments : [ask.moment ?? ''])
      for (const a of ask.angles?.length ? ask.angles : [''])
        all.push({
          name: [moment, a].filter(Boolean).join(' ') || ask.id,
          film: await film(target, {
            ...ask,
            moment,
            look: { ...(ANGLES[a] as Partial<Look>), ...ask.look },
          }),
        })
    return { png: toBase64(sheet(all, ask.cols)), said: all.map((q) => ({ name: q.name, ...said(q.film) })) }
  }
  return {
    target,
    subjects: () => target.subjects(),
    strip,
    /** Only the verdict, for many at a time. */
    judge: async (ask: Ask) => said(await film(target, { ...ask, frames: 2, width: 160, height: 110 })),
    beside,
    sounds: () => target.sounds?.() ?? [],
    hear: async (id: string) => {
      const q = target.sounds?.().find((s) => s.id === id)
      if (!q) throw new Error(`no sound ${id}`)
      const { x, rate } = await samples(q.url)
      return {
        id,
        name: q.name,
        ...hear(x, rate, q.loops),
        wave: bars(x, 60).map((v) => Math.round(v * 100) / 100),
      }
    },
  }
}
export function openDoor(target: Target) {
  const d = door(target)
  Object.assign(window, { __lens: d })
  return d
}
