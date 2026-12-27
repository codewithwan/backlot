/** What the Studio shows of this game: add a line for everything you make. An AI sees the same list and films from it. */
import { studio, worldThing } from 'backlot/studio'
import { PLAYERS, TEAMS } from '../src/players'
import values from '../src/values.json'
import { map, village } from '../src/world/field'
import { ready } from '../src/world/load'
import { bodyOf } from '../src/world/looks'
import { MOVES } from '../src/world/player'
import { Show } from '../src/world/show'
import { MOODS } from '../src/world/weather'
import { alone, IN_PLAY } from './alone'
import { game } from './game'
import { TECHNIQUES, technique } from './technique'

// bodies and village are read before anybody asks for one
await Promise.all([village(), ready(PLAYERS.flatMap((p) => [p.id, bodyOf(p.id, 'daily')]))])

export default studio({
  values: { 'src/values.json': values },
  things: [
    ...PLAYERS.map((p) => ({ id: p.id, name: p.name, group: TEAMS.find((t) => t.id === p.team)!.name, secs: 6, moments: [...MOVES, ...IN_PLAY], make: alone(p.id) })),
    ...PLAYERS.map((p) => ({ id: bodyOf(p.id, 'daily'), name: `${p.name}, own clothes`, group: TEAMS.find((t) => t.id === p.team)!.name, secs: 6, moments: MOVES, make: alone(p.id, 'daily') })),
    { id: 'map', name: 'Village map', group: 'Village', make: () => ({ object: map().object }) },
    worldThing('field', 'Field', () => new Show(), { group: 'Village' }),
    ...MOODS.map(([m, name]) => worldThing(`weather-${m}`, name, () => new Show('ujang', 'dribble', m), { group: 'Weather' })),
    { id: 'techniques', name: 'Techniques, on and off', group: 'Techniques', secs: 6, moments: Object.entries(TECHNIQUES).map(([id, t]) => [id, t.name] as const), make: technique },
    { id: 'match', name: 'Match', group: 'Village', secs: 30, moments: [['plastic', 'Own clothes, plastic ball'], ['leather', 'Team kit, leather ball'], ['throwin', 'Throw-in'], ['corner', 'Corner'], ['goalkick', 'Goal kick'], ['offside', 'Offside'], ['save', 'The keeper saves a shot'], ['special', 'Special move'], ['goal', 'Goal and celebration'], ['overhead', 'Overhead kick from a cross'], ['header', 'Header'], ['dribble', 'Skill past an opponent'], ['sombrero', 'Sombrero'], ['fall', 'Tackled to the ground']], make: game },
  ],
})
