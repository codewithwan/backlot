/** The pages before a match, one after the other: the title, who you are, and what kind of match it is. The village behind them is always the real one. */
import { PLAYERS, TEAMS } from '../players'
import { Big, Round, Tiles } from '../ui/Buttons'
import { Face, Icon, Logo } from '../ui/Icon'
import values from '../values.json'
import { BALLS, type Kind } from '../world/ball'
import { type Outfit, OUTFITS } from '../world/looks'
import { type Move, MOVES } from '../world/player'
import { type Mood, MOODS } from '../world/weather'
import { Card } from './Card'

export type Page = 'title' | 'who' | 'match'
export type Wishes = { at: number; move: Move; wear: Outfit; kind: Kind; mood: Mood; loud: boolean }
type Props = { page: Page; w: Wishes; wish: (w: Partial<Wishes>) => void; go: (p: Page) => void; begin: (auto?: boolean) => void }

export function Menu({ page, w, wish, go, begin }: Props) {
  const voice = <Round icon={w.loud ? 'sound' : 'silent'} name={w.loud ? 'Sound off' : 'Sound on'} press={() => wish({ loud: !w.loud })} look="voice" />,
    p = PLAYERS[w.at]
  if (page === 'title')
    return (
      <div className="page title">
        {voice}
        <Logo />
        <p>Five against five on the village field</p>
        <div className="doors">
          <Big icon="play" name="Play" look="gold" press={() => go('who')} />
          <Big icon="auto" name="Watch" press={() => begin(true)} />
        </div>
      </div>
    )
  const top = (name: string, back: Page) => (
    <header className="top">
      <Round icon="back" name="Back" press={() => go(back)} />
      <h1>{name}</h1>
      {voice}
    </header>
  )
  if (page === 'who')
    return (
      <div className="page who-page">
        {top('Pick a player', 'title')}
        <nav className="names">
          {TEAMS.map((t) => (
            <div className="team" key={t.id}>
              <header>
                <div className="crest">
                  <Icon n={t.id} />
                </div>
                <span style={{ backgroundColor: values[t.id].shirt }}>{t.name}</span>
              </header>
              {PLAYERS.map((q, i) =>
                q.team === t.id ? (
                  <button type="button" key={q.id} className={i === w.at ? 'on' : ''} onClick={() => wish({ at: i })}>
                    <Face id={q.id} />
                    <small>{q.name}</small>
                  </button>
                ) : null,
              )}
            </div>
          ))}
        </nav>
        <Card p={p} wear={w.wear} />
        <nav className="moves">
          {MOVES.map(([m, name]) => (
            <button type="button" key={m} className={m === w.move ? 'on' : ''} onClick={() => wish({ move: m })}>
              {name}
            </button>
          ))}
        </nav>
        <div className="next">
          <Big icon="ready" name="Next" look="gold" press={() => go('match')} />
        </div>
      </div>
    )
  return (
    <div className="page match-page">
      {top('Set up the match', 'who')}
      <div className="plan">
        <Tiles title="Ball" of={BALLS} at={w.kind} choose={(kind) => wish({ kind })} />
        <Tiles title="Clothes" of={OUTFITS} at={w.wear} choose={(wear) => wish({ wear })} />
        <Tiles title="Weather" of={MOODS} at={w.mood} choose={(mood) => wish({ mood })} />
      </div>
      <div className="next">
        <Big icon="auto" name="Watch" press={() => begin(true)} />
        <Big icon="ball" name="Kick off" look="gold" press={() => begin()} />
      </div>
    </div>
  )
}
