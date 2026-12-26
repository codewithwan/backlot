/** Is a sound file fit to be used? Works on the bare samples. */
export type Heard = {
  secs: number
  /** Loudest moment and the average of the loud parts, in decibels under full. */
  peak: number
  loud: number
  /** Silence before it begins, in seconds: what makes a button feel slow. */
  late: number
  /** Silence after it is over. */
  tail: number
  /** Where most of it sits, in hertz: low is dull, high is sharp. */
  bright: number
  faults: string[]
}
const dB = (x: number) => (x > 1e-6 ? 20 * Math.log10(x) : -120)
/** Loudness of the parts that are not silence, in blocks of fifty milliseconds. */
function loudness(x: Float32Array, rate: number) {
  const n = Math.round(rate * 0.05),
    l: number[] = []
  for (let i = 0; i + n <= x.length; i += n) {
    let s = 0
    for (let k = i; k < i + n; k++) s += x[k] * x[k]
    l.push(Math.sqrt(s / n))
  }
  if (!l.length) return dB(Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length)))
  const top = Math.max(...l),
    on = l.filter((v) => v > top * 0.1)
  return dB(Math.sqrt(on.reduce((s, v) => s + v * v, 0) / on.length))
}
/** The usual pitch, from how often the wave crosses zero, weighted by how loud it is there. */
function brightness(x: Float32Array, rate: number) {
  const n = 1024
  let up = 0,
    down = 0
  for (let i = 0; i + n <= x.length; i += n) {
    let turns = 0,
      s = 0
    for (let k = i + 1; k < i + n; k++) {
      if (x[k] * x[k - 1] < 0) turns++
      s += x[k] * x[k]
    }
    up += ((turns * rate) / (2 * n)) * s
    down += s
  }
  return down ? Math.round(up / down) : 0
}
export function hear(x: Float32Array, rate: number, loops = false): Heard {
  let peak = 0,
    flat = 0,
    first = x.length,
    last = 0
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i])
    if (v > peak) peak = v
    if (v > 0.999) flat++
    if (v > 0.004) {
      if (first === x.length) first = i
      last = i
    }
  }
  const out: Heard = {
    secs: x.length / rate,
    peak: dB(peak),
    loud: loudness(x, rate),
    late: Math.min(first, x.length) / rate,
    tail: (x.length - 1 - last) / rate,
    bright: brightness(x, rate),
    faults: [],
  }
  const say = (bad: boolean, text: string) => void (bad && out.faults.push(text))
  say(peak < 0.004, 'silent')
  say(flat > 8, `clipped ${flat} times`)
  if (loops) say(Math.abs(x[0] - x[x.length - 1]) > 0.06, 'a click where it begins again')
  else {
    say(out.late > 0.06, `begins ${Math.round(out.late * 1000)} ms late`)
    say(Math.abs(x[0]) > 0.08, 'a click at the start')
    say(Math.abs(x[x.length - 1]) > 0.05, 'cut off at the end')
    say(out.tail > 0.6, `${out.tail.toFixed(1)} s of nothing at the end`)
  }
  return out
}
/** The wave as so many bars, 0 to 1. */
export function bars(x: Float32Array, n: number) {
  return Array.from({ length: n }, (_, i) => {
    let top = 0
    for (let k = Math.floor((i / n) * x.length); k < ((i + 1) / n) * x.length; k++)
      top = Math.max(top, Math.abs(x[k]))
    return top
  })
}
