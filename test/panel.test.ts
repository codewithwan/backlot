/** The parts every page of the Studio is made of. */
import { describe, expect, test } from 'bun:test'
import { GROUPS, inOrder } from '../lens/ui/groups'
import { sorted } from '../lens/ui/list'
import { shareOf, snap } from '../lens/ui/slider'

describe('the parts', () => {
  test('groups stand in their order, whatever the order they were given in', () => {
    const all = Object.fromEntries([...GROUPS].reverse().map(([id]) => [id, { inside: id }]))
    expect(inOrder(all).map((g) => g.id)).toEqual(GROUPS.map(([id]) => id))
    expect(inOrder({ checks: { inside: 1 }, what: { inside: 2 } }).map((g) => g.name)).toEqual([
      'What it is',
      'Checks',
    ])
  })
  test('a variant is only found by searching', () => {
    const items = [
      { id: 'heron', name: 'Heron', group: 'Events' },
      { id: 'heron+two', name: 'Heron: Two', group: 'Events', of: 'heron' },
      { id: 'guppy', name: 'Guppy', group: 'Fish' },
    ]
    const ids = (word: string) => [...sorted(items, word).values()].flat().map((q) => q.id)
    expect(ids('')).toEqual(['heron', 'guppy'])
    expect(ids(' two ')).toEqual(['heron+two'])
    expect(ids('fish')).toEqual(['guppy'])
    expect(ids('nothing')).toEqual([])
  })
  test('a slider stays inside its ends and on its steps', () => {
    const r = { v: 0, min: 0, max: 2, step: 0.25, on: () => {} }
    expect([snap(-1, 0, 2, 0.25), snap(0.6, 0, 2, 0.25), snap(9, 0, 2, 0.25)]).toEqual([0, 0.5, 2])
    expect(shareOf({ ...r, v: 0.5 })).toBe(0.25)
  })
})
