/** The card of a player: how good he is, what he can do, and what only he can. */
import { type Player, rating, STATS, TEAMS } from '../players'
import { Icon } from '../ui/Icon'
import { lookOf, type Outfit } from '../world/looks'

const big = (s: string) => s[0].toUpperCase() + s.slice(1),
  LEGS = { right: 'right foot', left: 'left foot', both: 'both feet' } as const
export function Card({ p, wear }: { p: Player; wear: Outfit }) {
  const bare = lookOf(p.id, wear).feet === 'bare',
    team = TEAMS.find((t) => t.id === p.team)!
  return (
    <aside className="card">
      <header>
        <div className="rating">
          <b>{rating(p)}</b>
          <span>{big(p.position)}</span>
        </div>
        <div className="who">
          <h1>{p.name}</h1>
          <p>{`${team.name}, no. ${p.number}`}</p>
          <p>{`${p.age} years old, ${LEGS[p.foot]}`}</p>
          <p>{bare ? 'Barefoot' : p.shoes === 'Barefoot' ? 'Football boots' : p.shoes}</p>
        </div>
      </header>
      <div className="stats">
        {[...STATS.map((s) => [big(s), p.stats[s]] as const), ['Plastic ball', p.plastic] as const].map(([name, n]) => (
          <div className="stat" key={name}>
            <span className="name">{name}</span>
            <span className="bar">
              <i className={n >= 80 ? 'top' : ''} style={{ width: `${n}%` }} />
            </span>
            <b>{n}</b>
          </div>
        ))}
      </div>
      <footer>
        <div className="crest">
          <Icon n="special" />
        </div>
        <div>
          <span>Special</span>
          <b>{p.trick}</b>
        </div>
      </footer>
    </aside>
  )
}
