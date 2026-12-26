/** Choosing a colour: three sliders and the code. */
import { useRef, useState } from 'react'
import { Pop } from './Pop'
import { Dial } from './Dials'
import { TextBox } from './Text'

type Hsl = [hue: number, strength: number, light: number]
export function toHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
    hi = Math.max(r, g, b),
    d = hi - Math.min(r, g, b),
    l = hi - d / 2,
    h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l * 100]
}
export function toHex([h, s, l]: Hsl) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100),
    part = (n: number) => {
      const k = (n + h / 30) % 12,
        v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
      return Math.round(v * 255)
        .toString(16)
        .padStart(2, '0')
    }
  return `#${part(0)}${part(8)}${part(4)}`
}
const whole = (v: number) => String(Math.round(v))
const RAINBOW = `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((h) => `hsl(${h} 90% 55%)`).join()})`

export function Colour({ name, v, on }: { name: string; v: string; on: (hex: string) => void }) {
  const me = useRef<HTMLButtonElement>(null),
    [now, setNow] = useState<Hsl | null>(null),
    [code, setCode] = useState<string | null>(null)
  // kept apart from the code: grey has no hue of its own to come back to
  const set = (i: number, x: number) => {
    const next = now!.map((q, j) => (j === i ? x : q)) as Hsl
    setNow(next)
    on(toHex(next))
  }
  return (
    <>
      <button
        ref={me}
        type="button"
        className="lu-btn"
        aria-expanded={!!now}
        onClick={() => setNow(now ? null : toHsl(v))}
      >
        <i className="lu-dot" style={{ background: v }} />
        {name}
      </button>
      {now && (
        <Pop at={me} wide={250} close={() => setNow(null)}>
          <div className="lu s-colour">
            <Dial name="Hue" v={now[0]} max={360} step={1} says={whole} on={(x) => set(0, x)} bar={RAINBOW} />
            <Dial
              name="Strength"
              v={now[1]}
              max={100}
              step={1}
              says={whole}
              on={(x) => set(1, x)}
              bar={`linear-gradient(90deg, ${toHex([now[0], 0, now[2]])}, ${toHex([now[0], 100, now[2]])})`}
            />
            <Dial
              name="Light"
              v={now[2]}
              max={100}
              step={1}
              says={whole}
              on={(x) => set(2, x)}
              bar={`linear-gradient(90deg, #000, ${toHex([now[0], now[1], 50])}, #fff)`}
            />
            <TextBox
              aria-label="Code of the colour"
              value={code ?? v}
              maxLength={7}
              onFocus={() => setCode(v)}
              onBlur={() => setCode(null)}
              onChange={(e) => {
                setCode(e.target.value)
                if (!/^#[0-9a-f]{6}$/i.test(e.target.value)) return
                on(e.target.value.toLowerCase())
                setNow(toHsl(e.target.value))
              }}
            />
          </div>
        </Pop>
      )}
    </>
  )
}
