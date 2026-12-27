/** The plan: nobody's words are lost, two may write at once, and "good" is the person's to say. */
import { beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Project, project, BACKLOT } from '../build/project'
import { doIt } from '../deeds/all'
import { TOOLS } from '../mcp'
import { fits, moved, type PlanCard, type SeenCard, titleOf, type Who } from '../studio/plan'

let p: Project
const act = async (by: Who, name: string, q = {}) =>
    (await doIt(p, name, q, undefined, by)) as { text: string; data: SeenCard },
  person = (name: string, q = {}) => act('person', name, q),
  claude = (name: string, q = {}) => act('claude', name, q),
  all = () => JSON.parse(readFileSync(p.at('plan.json'), 'utf8')) as PlanCard[],
  card = (id: string) => all().find((c) => c.id === id)!
beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), 'backlot-plan-'))
  writeFileSync(join(dir, 'backlot.json'), '{ "name": "A", "id": "org.a" }')
  p = project(dir)
})
describe('a card', () => {
  test('keeps what was said letter by letter, and is named after it', async () => {
    const words = 'bisa berenang gasi?  Kayak ikan gitu,, "cepet"\nterus lompat'
    const { data } = await claude('plan_add', { words, column: 'next', points: ['It floats'] })
    expect([data.id, data.title]).toEqual(['bisa-berenang-gasi', 'bisa berenang gasi?'])
    expect(card(data.id).words).toBe(words)
    // what is empty is not written, so git shows only what there is
    expect(Object.keys(all()[0])).toEqual(['id', 'title', 'kind', 'column', 'words', 'at', 'points'])
    expect((await claude('plan_read')).text).toContain(
      'Next\n  bisa berenang gasi? (bisa-berenang-gasi; feat, 0 of 1 points)',
    )
  })
  test('is changed by both, but its words only by the person, and the old ones stay', async () => {
    await person('plan_add', { words: 'a red hat' })
    await expect(claude('plan_edit', { id: 'a-red-hat', words: 'a blue hat' })).rejects.toThrow(
      'stay as they were',
    )
    await person('plan_edit', { id: 'a-red-hat', words: 'a blue hat' })
    expect(card('a-red-hat').words).toBe('a blue hat')
    expect(card('a-red-hat').notes[0].text).toBe('Said before: a red hat')
  })
  test('holds points that are ticked by word or number, and commits only once', async () => {
    await claude('plan_add', { title: 'Swim', points: ['It floats', 'It dives'] })
    await claude('plan_note', { id: 'swim', tick: ['It floats', '2'], commits: ['abc1234'] })
    await claude('plan_note', { id: 'swim', untick: ['2'], commits: ['abc1234'], text: 'it sinks' })
    await claude('plan_edit', { id: 'swim', points: ['It floats', 'It breathes'] })
    const c = card('swim')
    expect(c.points).toEqual([
      { what: 'It floats', ok: true },
      { what: 'It breathes', ok: false },
    ])
    expect([c.commits, c.notes[0].by, c.notes[0].text]).toEqual([['abc1234'], 'claude', 'it sinks'])
    await expect(claude('plan_note', { id: 'swim', tick: ['9'] })).rejects.toThrow('no point "9"')
  })
  test('that is not there, or a file that cannot be read, is said and nothing is written', async () => {
    await expect(claude('plan_move', { id: 'x', to: 'doing' })).rejects.toThrow('no card "x"')
    writeFileSync(p.at('plan.json'), '<<<<<<< HEAD')
    await expect(person('plan_add', { words: 'more' })).rejects.toThrow('cannot be read')
    expect(readFileSync(p.at('plan.json'), 'utf8')).toBe('<<<<<<< HEAD')
  })
})
describe('moving', () => {
  test('puts it in front of another or at the end, and changes one line when it can', async () => {
    for (const title of ['a', 'b', 'c']) await person('plan_add', { title, column: 'next' })
    await person('plan_move', { id: 'c', to: 'next', before: 'a' })
    expect(all().map((c) => c.id)).toEqual(['c', 'a', 'b'])
    await person('plan_move', { id: 'c', to: 'next' })
    expect(all().map((c) => c.id)).toEqual(['a', 'b', 'c'])
    await claude('plan_move', { id: 'b', to: 'doing' })
    expect(all().map((c) => `${c.id} ${c.column}`)).toEqual(['a next', 'b doing', 'c next'])
  })
  test('is refused when somebody else changed the card since it was looked at', async () => {
    const { data } = await person('plan_add', { title: 'a' })
    await claude('plan_move', { id: 'a', to: 'doing', seen: data.rev })
    await expect(person('plan_move', { id: 'a', to: 'next', seen: data.rev })).rejects.toThrow(
      'somebody else',
    )
    await expect(person('plan_edit', { id: 'a', title: 'x', seen: data.rev })).rejects.toThrow(
      'somebody else',
    )
    expect([card('a').column, card('a').title]).toEqual(['doing', 'a'])
  })
  test('to Done past the person is not for an AI, nor is putting a wish aside', async () => {
    await claude('plan_add', { title: 'a', column: 'doing' })
    await claude('review_show', { title: 'A', look: ['play'], card: 'a' })
    await expect(claude('plan_move', { id: 'a', to: 'done' })).rejects.toThrow('waits for the person')
    await claude('plan_move', { id: 'a', to: 'doing' })
    await expect(claude('plan_move', { id: 'a', to: 'done' })).rejects.toThrow('waits for the person')
    await expect(claude('plan_move', { id: 'a', to: 'aside' })).rejects.toThrow('only the person')
    await claude('plan_add', { title: 'b', column: 'doing' })
    await claude('plan_move', { id: 'b', to: 'check' })
    await expect(claude('plan_move', { id: 'b', to: 'done' })).rejects.toThrow('waits for the person')
    // what nobody can see needs nobody's eyes
    await claude('plan_add', { title: 'c', kind: 'refactor', column: 'doing' })
    await claude('plan_move', { id: 'c', to: 'done' })
    expect(card('c').column).toBe('done')
    // the person says it is done: then it does not wait in the room Check either
    await person('plan_move', { id: 'a', to: 'done' })
    expect((await claude('review_read')).text).toBe('1 found good')
    expect(TOOLS.filter((d) => d.name.startsWith('plan_'))).toHaveLength(5)
  })
})
describe('what is put up', () => {
  test('goes to To check, back to Doing with the reason, and to Done on good', async () => {
    await person('plan_add', { words: 'it should run', column: 'next' })
    const { data } = await claude('review_show', {
      title: 'It runs',
      look: ['robot/run'],
      card: 'it-should-run',
    })
    expect([card('it-should-run').column, card('it-should-run').review]).toEqual(['check', data.id])
    await person('review_say', { id: data.id, state: 'again', words: 'too stiff' })
    expect(card('it-should-run').column).toBe('doing')
    expect(card('it-should-run').notes.at(-1)).toMatchObject({ by: 'person', text: 'too stiff' })
    expect((await claude('plan_read')).text).toContain('put up as it-runs: not yet')
    await claude('review_show', { id: data.id, note: 'softer' })
    expect(card('it-should-run').column).toBe('check')
    await person('review_say', { id: data.id, state: 'good' })
    expect(card('it-should-run').column).toBe('done')
    await expect(claude('review_show', { title: 'x', card: 'nobody' })).rejects.toThrow('no card "nobody"')
  })
  test('comes before anything new when it was not right', async () => {
    await claude('plan_add', { words: 'one', column: 'doing' })
    await claude('plan_add', { words: 'two', column: 'doing' })
    const { data } = await claude('review_show', { title: 'Two', look: ['play'], card: 'two' })
    await claude('plan_add', { words: 'three', column: 'doing' })
    await person('review_say', { id: data.id, state: 'again', words: 'no' })
    const doing = ((await claude('plan_read')).data as unknown as SeenCard[]).filter(
      (c) => c.column === 'doing',
    )
    expect(doing.map((c) => c.id)).toEqual(['two', 'one', 'three'])
  })
  test('gets a card by itself when the person says something about it that nobody planned', async () => {
    await claude('review_show', { title: 'The sea', look: ['sea/calm', 'play'] })
    await person('review_say', { id: 'the-sea', state: 'again', words: 'too blue' })
    expect(card('the-sea')).toMatchObject({
      column: 'doing',
      words: 'too blue',
      about: ['sea/calm'],
      review: 'the-sea',
    })
    await person('review_say', {
      state: 'again',
      words: 'the tree is too low',
      title: 'Tree',
      look: ['tree/'],
    })
    expect(card('the-tree-is-too-low')).toMatchObject({ column: 'next', kind: 'fix', review: 'tree' })
  })
})
test('two who write at the same time lose nothing', async () => {
  const run = (n: number) =>
    Bun.spawn(
      [
        process.execPath,
        '-e',
        `import { project } from '${BACKLOT}/build/project'
import { doIt } from '${BACKLOT}/deeds/all'
const p = project(process.cwd())
for (let i = 0; i < 25; i++) await doIt(p, 'plan_add', { title: '${n} ' + i })
for (let i = 0; i < 10; i++) await doIt(p, 'plan_note', { id: 'both', text: '${n} ' + i })`,
      ],
      { cwd: p.root, stderr: 'inherit' },
    ).exited
  await person('plan_add', { title: 'both' })
  expect(await Promise.all([run(1), run(2), run(3)])).toEqual([0, 0, 0])
  expect(all()).toHaveLength(76)
  expect(card('both').notes).toHaveLength(30)
  expect(existsSync(join(p.out, 'lists.lock'))).toBe(false)
}, 20000)
test('what somebody said gives a title that fits, and everything on a card can be found', () => {
  expect(titleOf('Lebih cepat. Dan lebih tinggi')).toBe('Lebih cepat')
  expect(titleOf('x'.repeat(200))).toHaveLength(64)
  expect(titleOf('one two three four five six seven eight nine ten eleven twelve thirteen')).toMatch(
    /twelve…$/,
  )
  const c = {
    id: 'a',
    title: 'Hat',
    kind: 'fix',
    words: 'Merah dong',
    about: ['robot/run'],
    points: [],
    notes: [],
    commits: [],
  }
  const has = (find: string) => fits(c as unknown as PlanCard, find)
  expect([has(''), has('merah fix'), has('ROBOT'), has('merah blue')]).toEqual([true, true, true, false])
  expect(moved([c as unknown as PlanCard], 'nobody', 'done')).toHaveLength(1)
})
