/** What the Studio shows of this game: add a line for everything you make. An AI sees the same list and films from it. */
import { studio, worldThing } from 'backlot/studio'
import { Game } from '../src/world/game'
import { Robot } from '../src/world/robot'
import { cloud, Crystal, island, stone, tree } from '../src/world/things'
import values from '../src/values.json'

export default studio({
  values: { 'src/values.json': values },
  things: [
    {
      ...{ id: 'robot', name: 'Robot', group: 'Characters', secs: 3 },
      moments: [
        ['stand', 'Stands'],
        ['run', 'Runs'],
        ['jump', 'Jumps'],
      ],
      make(moment) {
        const r = new Robot()
        let t = 0
        // it is running already when somebody looks
        for (let i = 0; i < 60; i++) r.step(1 / 60, moment === 'run' ? 1 : 0, null)
        return {
          object: r.object,
          step(secs) {
            const was = t
            t = (t + secs) % 1.5
            // up for three quarters of a second, then it stands
            const up = moment === 'jump' && t > 0.3 && t < 1.05
            if (moment === 'jump' && was <= 1.05 && t > 1.05) r.land(0.7)
            r.object.position.y = up ? (t - 0.3) * (1.05 - t) * 12 : 0
            r.step(secs, moment === 'run' ? 1 : 0, up ? 9 * (0.675 - t) : null)
          },
        }
      },
    },
    { id: 'crystal', name: 'Crystal', group: 'Things', secs: 2.6, ...crystal() },
    { id: 'tree', name: 'Tree', group: 'Things', secs: 5, make: () => tree() },
    { id: 'stone', name: 'Stone', group: 'Things', make: () => ({ object: stone() }) },
    { id: 'cloud', name: 'Cloud', group: 'Things', make: () => ({ object: cloud() }) },
    { id: 'ground', name: 'Ground', group: 'Things', make: () => ({ object: island() }) },
    worldThing('island', 'Island', () => new Game()),
  ],
})
function crystal() {
  return {
    moments: [
      ['float', 'Floats'],
      ['take', 'Is taken'],
    ] as const,
    make(moment: string) {
      const c = new Crystal()
      if (moment === 'take') c.take()
      return c
    },
  }
}
