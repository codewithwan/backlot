/** What lies over a match: who you are, the score, the small map, what just happened, a stick and buttons, and the end.
    What moves in every picture (names, bars, dots) is moved by world/street.ts itself: `street.pin`. */
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { PLAYERS, TEAMS } from './players'
import { Big, Round } from './ui/Buttons'
import { Face, Icon } from './ui/Icon'
import values from './values.json'
import type { Pad, State, Street } from './world/street'

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`

/** It follows the finger, also when that leaves it. All the way out is a sprint. */
function Stick({ pad }: { pad: Pad }) {
  const [at, move] = useState<readonly [number, number]>([0, 0]),
    held = useRef<number | null>(null),
    put = (e: PointerEvent<HTMLDivElement>) => {
      const b = e.currentTarget.getBoundingClientRect(),
        r = b.width / 2,
        [x, y] = [(e.clientX - b.left - r) / r, (e.clientY - b.top - r) / r],
        far = Math.hypot(x, y),
        l = Math.max(1, far)
      move([x / l, y / l])
      // a little to the side is nothing yet
      Object.assign(pad, far < 0.16 ? { x: 0, y: 0, sprint: false } : { x: x / l, y: -y / l, sprint: far > 0.92 })
    },
    off = () => {
      held.current = null
      move([0, 0])
      Object.assign(pad, { x: 0, y: 0, sprint: false })
    }
  return (
    <div
      className="stick"
      onPointerDown={(e) => {
        held.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        put(e)
      }}
      onPointerMove={(e) => {
        if (held.current === e.pointerId) put(e)
      }}
      onPointerUp={off}
      onPointerCancel={off}
    >
      {['W', 'A', 'S', 'D'].map((k) => (
        <kbd key={k} className={`at${k}`}>
          {k}
        </kbd>
      ))}
      <i style={{ left: `${29 + at[0] * 29}%`, top: `${29 + at[1] * 29}%` }} />
    </div>
  )
}
type What = 'shoot' | 'pass' | 'trick' | 'special'
/** One round button: a picture that fills it, its name, and on the lower rim the key that does the same. */
function Act({ pad, what, icon, name, code, look = '', children }: { pad: Pad; what: What; icon: string; name: string; code: string; look?: string; children?: ReactNode }) {
  const [on, press] = useState(false),
    put = (is: boolean) => {
      pad[what] = is
      press(is)
    }
  return (
    <div
      className={`act ${what} ${look} ${on ? 'on' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        put(true)
      }}
      onPointerUp={() => put(false)}
      onPointerCancel={() => put(false)}
    >
      {children}
      <Icon n={icon} />
      <small>{name}</small>
      <kbd>{code}</kbd>
    </div>
  )
}
/** Who you are right now, his breath, and what he has collected for his special thing. */
function Me({ street, s }: { street: Street; s: State }) {
  const p = PLAYERS.find((q) => q.id === s.hero)
  if (!p) return null
  return (
    <div className={s.fury ? 'me fury' : 'me'}>
      <div className="plate">
        <b>{p.name}</b>
        <div className="bar wind">
          <i ref={street.pin('wind')} />
        </div>
        <div className={s.ready ? 'bar power full' : 'bar power'}>
          <i ref={street.pin('power')} />
        </div>
      </div>
      <div className="disc" style={{ backgroundColor: values[p.team].shirt }}>
        <Face id={p.id} />
      </div>
      <em>{p.number}</em>
    </div>
  )
}
function Score({ s, you }: { s: State; you: number }) {
  return (
    <div className="score">
      {TEAMS.map((t, i) => (
        <div key={t.id} className={`side s${i}`} style={{ backgroundColor: values[t.id].shirt }}>
          <span>{t.name}</span>
          {i === you ? <u>you</u> : null}
          <div className="crest">
            <Icon n={t.id} />
          </div>
        </div>
      ))}
      <div className="count">
        <b key={`a${s.score[0]}`}>{s.score[0]}</b>
        <i>-</i>
        <b key={`b${s.score[1]}`}>{s.score[1]}</b>
      </div>
      <div className={s.left <= 10 || s.golden ? 'clock hot' : 'clock'}>{s.golden ? 'Golden goal' : clock(s.left)}</div>
    </div>
  )
}
function Radar({ street, hero }: { street: Street; hero: string }) {
  return (
    <div className="radar">
      <div>
        <s />
        <u />
        {street.match.men.map((m, i) => (
          <i key={m.who.id} className={m.who.id === hero ? 'me1' : ''} ref={street.pin(`dot${i}`)} style={{ backgroundColor: values[m.who.team].shirt }} />
        ))}
        <i className="ball" ref={street.pin('dotBall')} />
      </div>
    </div>
  )
}
/** One line that says what to do now. With time one knows it, so each is only told for a while. */
function Coach({ s }: { s: State }) {
  const what = s.auto ? '' : s.aims ? s.aims : s.phase !== 'play' ? '' : s.ready ? 'special' : s.ball ? 'ball' : s.theirs ? (s.prey === 2 ? 'free' : s.prey ? 'near' : 'far') : '',
    told = useRef<Record<string, number>>({}),
    [shown, show] = useState('')
  useEffect(() => {
    if (!what) return show('')
    told.current[what] = (told.current[what] ?? 0) + 1
    show(told.current[what] > (what === 'special' ? 9 : 4) ? '' : what)
  }, [what])
  const say: Record<string, [string, string]> = {
    ball: ['K', 'Hold for power, let go to shoot'],
    far: ['K', 'Hold to chase the ball'],
    near: ['K', 'Press when the ring turns green to win it'],
    free: ['K', 'Now!'],
    special: ['U', 'Special ready, press it!'],
    throwin: ['J', 'Aim, then press to throw'],
    corner: ['K', 'Hold and let go: a cross to the goal'],
    goalkick: ['J', 'Aim your keeper. J is short, hold K for far'],
    keeper: ['J', 'Aim your keeper. J throws, hold K for far'],
    freekick: ['J', 'Aim, then J to pass or hold K to shoot'],
  }
  if (!shown) return null
  return (
    <div className={`coach ${shown}`} key={shown}>
      <kbd>{say[shown][0]}</kbd>
      <p>{say[shown][1]}</p>
    </div>
  )
}
export function Match({ street, loud, voice, again, back }: { street: Street; loud: boolean; voice: () => void; again: () => void; back: () => void }) {
  const [s, set] = useState<State | null>(null)
  useEffect(() => {
    street.listen(set)
  }, [street])
  if (!s) return null
  const { pad, match } = street,
    you = match.you ?? 0,
    won = s.score[you] > s.score[1 - you],
    hero = PLAYERS.find((q) => q.id === s.hero),
    // who the loud message is about
    // with the ball in his hands, or before him on the ground, he only passes: short, or far
    aims = s.aims !== '',
    throws = s.aims === 'throwin' || s.aims === 'keeper',
    star = s.loud === 'special' ? s.hero : s.loud === 'ours' || s.loud === 'theirs' ? (match.scorer?.who.id ?? '') : ''
  return (
    <>
      {/* they stay, unseen, so that a finger that is still down is not forgotten */}
      {s.phase === 'end' ? null : (
        <div className={s.phase === 'goal' ? 'hands away' : s.auto ? 'hands auto' : 'hands'}>
          <div className="tag" ref={street.pin('me')}>
            <b>{hero?.name}</b>
          </div>
          <div className={s.prey === 2 ? 'prey now' : 'prey'} ref={street.pin('prey')}>
            <kbd>K</kbd>
          </div>
          <Stick pad={pad} />
          <Act pad={pad} what="pass" icon={s.ball ? 'pass' : 'change'} name={throws ? 'Throw' : s.ball ? 'Pass' : 'Switch'} code="J" />
          <Act pad={pad} what="shoot" icon={s.ball ? 'shoot' : 'tackle'} name={s.aims === 'corner' ? 'Cross' : aims && s.aims !== 'freekick' ? 'Far' : s.ball ? 'Shoot' : 'Tackle'} code="K" look={s.ball ? '' : s.prey === 2 ? 'take free' : 'take'} />
          <Act pad={pad} what="trick" icon={s.ball ? 'trick' : 'slide'} name={s.ball ? 'Skill' : 'Slide'} code="L" look={aims ? 'lock' : ''} />
          <Act pad={pad} what="special" icon="special" name="Special" code="U" look={s.ready || s.fury ? 'ready' : 'lock'} />
          <Me street={street} s={s} />
          <Radar street={street} hero={s.hero} />
          <Coach s={s} />
        </div>
      )}
      <Score s={s} you={you} />
      {s.phase === 'end' ? null : (
        <div className="tools">
          <button type="button" className={s.auto ? 'self on' : 'self'} onClick={() => street.auto()}>
            <Icon n="auto" />
            <span>Auto</span>
            <kbd>O</kbd>
          </button>
          <Round icon="pause" name="Pause" press={() => street.pause()} />
        </div>
      )}
      {s.phase === 'ready' && s.score[0] + s.score[1] === 0 ? (
        <div className="versus">
          {TEAMS.map((t, i) => (
            <div key={t.id} className={`v${i}`} style={{ backgroundColor: values[t.id].shirt }}>
              <Icon n={t.id} />
              <b>{t.name}</b>
            </div>
          ))}
          <em>VS</em>
        </div>
      ) : null}
      {s.shout && s.phase !== 'end' ? (
        <div className={s.loud ? `shout loud ${s.loud}` : 'shout'} key={s.shout}>
          <div>
            {star ? (
              <div className="disc">
                <Face id={star} />
              </div>
            ) : null}
            <span>{s.shout}</span>
          </div>
        </div>
      ) : null}
      {s.phase === 'end' ? (
        <div className={won ? 'end won' : 'end'}>
          <div className="crest">
            <Icon n={won ? 'cup' : 'ball'} />
          </div>
          <h1>{won ? 'You won!' : 'You lost'}</h1>
          <p>
            <span style={{ backgroundColor: values.rawa.shirt }}>{TEAMS[0].name}</span>
            <b>{`${s.score[0]} - ${s.score[1]}`}</b>
            <span style={{ backgroundColor: values.kebon.shirt }}>{TEAMS[1].name}</span>
          </p>
          <div>
            <Big icon="back" name="Back" press={back} />
            <Big icon="again" name="Play again" look="gold" press={again} />
          </div>
        </div>
      ) : null}
      {s.paused ? (
        <div className="halt">
          <div>
            <h1>Paused</h1>
            <Big icon="play" name="Go on" look="gold" press={() => street.pause(false)} />
            <Big icon="again" name="Start again" press={again} />
            <Big icon={loud ? 'sound' : 'silent'} name={loud ? 'Sound is on' : 'Sound is off'} press={voice} />
            <Big icon="out" name="Leave" press={back} />
          </div>
        </div>
      ) : null}
    </>
  )
}
