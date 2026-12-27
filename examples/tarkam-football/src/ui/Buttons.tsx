/** The few kinds of buttons there are. One page has one golden one: what most people came for. */
import { Icon } from './Icon'

export function Big({ icon, name, press, look = '' }: { icon: string; name: string; press: () => void; look?: '' | 'gold' | 'green' }) {
  return (
    <button type="button" className={`big ${look}`} onClick={press}>
      <Icon n={icon} />
      <span>{name}</span>
    </button>
  )
}
/** A round one with only a picture. `name` is what it says to whoever cannot see it. */
export function Round({ icon, name, press, look = '' }: { icon: string; name: string; press: () => void; look?: string }) {
  return (
    <button type="button" className={`round ${look}`} aria-label={name} onClick={press}>
      <Icon n={icon} />
    </button>
  )
}
/** Some things of which one is chosen, each with its picture. */
export function Tiles<T extends string>({ title, of, at, choose }: { title: string; of: readonly (readonly [T, string])[]; at: T; choose: (t: T) => void }) {
  return (
    <section className="tiles">
      <h2>{title}</h2>
      <div>
        {of.map(([id, name]) => (
          <button type="button" key={id} className={id === at ? 'tile on' : 'tile'} onClick={() => choose(id)}>
            <Icon n={id} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
