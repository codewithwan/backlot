/** Every place in the Studio has an address, so it can be sent to somebody: #things/hero/walk, #film/hero/walk, #plan/red-hat, #screens/menu, #git. */
export const ROOMS = [
  ['check', 'Check'],
  ['plan', 'Plan'],
  ['screens', 'Screens'],
  ['things', 'Things'],
  ['play', 'Play'],
  ['sounds', 'Sounds'],
  ['files', 'Files'],
  ['git', 'Git'],
  ['build', 'Build'],
] as const
export type RoomId = (typeof ROOMS)[number][0] | 'film'
export type Place = { room: RoomId; id: string; moment: string }
export function readPlace(hash: string): Place {
  const [room, id = '', moment = ''] = hash.replace(/^#/, '').split('/').map(decodeURIComponent),
    known = room === 'film' || ROOMS.some(([k]) => k === room)
  return { room: known ? (room as RoomId) : 'things', id, moment }
}
/** Rooms with something of their own in the address. */
const HOLDS: RoomId[] = ['things', 'film', 'check', 'plan', 'screens']
export const writePlace = ({ room, id, moment }: Place) =>
  `#${[room, ...(HOLDS.includes(room) ? [id, moment] : [])].filter(Boolean).map(encodeURIComponent).join('/')}`
