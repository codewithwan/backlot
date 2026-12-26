/** One list of what can be done, three doors: the terminal, the Studio and an AI. */
import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { read } from '../cli'
import { DEEDS, deed, doIt } from '../deeds/all'
import { fit, schema } from '../deeds/deed'
import { later, news, point } from '../deeds/versions'
import { project } from '../build/project'
import { follow } from '../build/cache'
import { settings } from '../lens/serve'
import { answer, tool, TOOLS } from '../mcp'
import { readPlace, ROOMS, writePlace } from '../studio/address'

test('every deed has a name of its own and says what it does', () => {
  expect(new Set(DEEDS.map((d) => d.name)).size).toBe(DEEDS.length)
  for (const d of DEEDS) {
    expect(d.name).toMatch(/^[a-z_]+$/)
    expect(d.about.length).toBeGreaterThan(20)
    expect(schema(d).type).toBe('object')
  }
})
test('only pushing leaves this computer, and an AI is told to ask first', () => {
  const out = DEEDS.filter((d) => d.does === 'sends')
  expect(out.map((d) => d.name)).toEqual(['git_push'])
  expect(out[0].about).toContain('Ask the person first')
  expect(tool(out[0]).annotations.readOnlyHint).toBe(false)
})
test('what does not fit is refused before anything happens', () => {
  const film = deed('film')!
  expect(() => fit(film, {})).toThrow('needs "id"')
  expect(() => fit(film, { id: 'a', secs: '2' })).toThrow('a number')
  expect(() => fit(film, { id: 'a', out: '/etc' })).toThrow('knows no')
  expect(fit(film, { id: 'a', moments: ['run'] })).toEqual({ id: 'a', moments: ['run'] })
})
test('words of the terminal become the same questions', () => {
  expect(read(deed('film')!, ['hero', '--moments', 'run,jump', '--secs', '2', '--real'])).toEqual({
    ...{ id: 'hero', moments: ['run', 'jump'], secs: 2, real: true },
  })
  expect(read(deed('set_value')!, ['robot.speed', '7'])).toEqual({ path: 'robot.speed', value: 7 })
  expect(read(deed('set_value')!, ['robot.colour', '#ffffff'])).toEqual({
    path: 'robot.colour',
    value: '#ffffff',
  })
  expect(read(deed('judge')!, ['a', 'b'])).toEqual({ ids: ['a', 'b'] })
  expect(() => read(deed('info')!, ['more'])).toThrow('does not know')
})
test('an AI is greeted in its own version, and mistakes come back as answers', async () => {
  const say = (method: string, params = {}, id: number | undefined = 1) =>
    answer({ jsonrpc: '2.0', ...(id && { id }), method, params }, '/nowhere') as Promise<any>
  expect((await say('initialize', { protocolVersion: '2024-11-05' })).result.protocolVersion).toBe(
    '2024-11-05',
  )
  expect((await say('initialize', { protocolVersion: '1999' })).result.protocolVersion).toBe('2025-06-18')
  expect(await answer({ jsonrpc: '2.0', method: 'notifications/initialized' }, '/')).toBeNull()
  expect((await say('tools/list')).result.tools).toHaveLength(DEEDS.filter((d) => !d.person).length)
  expect((await say('tools/call', { name: 'rm' })).error.code).toBe(-32602)
  const r = (await say('tools/call', { name: 'info' })).result
  expect([r.isError, r.content[0].text]).toEqual([true, expect.stringContaining('backlot.json')])
})
test('Lens finds the Studio by itself, and a page of its own where a game names one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'backlot-lens-')),
    own = { dir: '.', start: 'x {port}', page: '/#own' }
  expect(() => settings(dir)).toThrow('no lens.json')
  writeFileSync(join(dir, 'backlot.json'), '{}')
  expect(settings(dir).page).toBe('/studio#film')
  writeFileSync(join(dir, 'backlot.json'), JSON.stringify({ lens: own }))
  expect(settings(dir)).toEqual(own)
})
test('the copy Bun keeps of Backlot is told once to bring new versions along, and no other is touched', async () => {
  const cache = mkdtempSync(join(tmpdir(), 'backlot-cache-')),
    bare = (name: string, url: string) => {
      const at = join(cache, name)
      Bun.spawnSync(['git', 'init', '--quiet', '--bare', at])
      Bun.spawnSync(['git', '-C', at, 'config', 'remote.origin.url', url])
      return () => readFileSync(join(at, 'config'), 'utf8')
    },
    mine = bare('1.git', 'https://x.test/backlot.git'),
    other = bare('2.git', 'https://x.test/other.git'),
    before = other()
  expect(await follow('git+https://x.test/backlot.git', cache, cache)).toBe(true)
  expect(mine()).toContain('+refs/tags/*:refs/tags/*')
  expect(await follow('git+https://x.test/backlot.git', cache, cache)).toBe(false)
  expect(other()).toBe(before)
})
test('versions are numbers, not letters; the news is only what is new', () => {
  expect(later('0.10.0', '0.9.9')).toBe(true)
  expect(later('0.2.0', '0.2.0')).toBe(false)
  const text = '# Changes\n\n## 0.3.0\nc\n\n## 0.2.0\nb\n\n## 0.1.0\na\n'
  expect(news(text, '0.1.0', '0.2.0')).toBe('## 0.2.0\nb')
  expect(
    JSON.parse(point('{"name":"g","dependencies":{"three":"1","backlot":"x"}}', 'git+y', '0.2.0')),
  ).toEqual({
    ...{ name: 'g', dependencies: { three: '1', backlot: 'git+y#v0.2.0' } },
  })
})
test('every room of the Studio has an address that leads back to it', () => {
  for (const [room] of ROOMS) expect(readPlace(writePlace({ room, id: '', moment: '' })).room).toBe(room)
  const at = { room: 'film' as const, id: 'a b', moment: 'x/y' }
  expect(readPlace(writePlace(at))).toEqual(at)
  expect(readPlace('#what/ever').room).toBe('things')
})
test('an AI puts something up, a person judges it, and the AI reads that', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'backlot-review-'))
  writeFileSync(join(dir, 'backlot.json'), '{ "name": "A", "id": "org.a" }')
  const p = project(dir),
    act = (name: string, q = {}) => doIt(p, name, q),
    says = async () => (await act('review_read')).text
  expect(await says()).toBe('nothing was put up yet')
  await act('review_show', { title: 'The robot runs', note: 'Its arms', look: ['robot/run', 'play'] })
  expect(await says()).toBe('not looked at: The robot runs (the-robot-runs; robot/run, play)')
  await act('review_say', { id: 'the-robot-runs', state: 'again', words: 'too stiff' })
  expect(await says()).toContain('the person: too stiff')
  await act('review_show', { id: 'the-robot-runs', note: 'softer' })
  expect(await says()).toContain('earlier: too stiff')
  await act('review_say', { id: 'the-robot-runs', state: 'good' })
  expect(await says()).toBe('1 found good')
  await expect(act('review_show', { title: 'x', look: ['../secret.png'] })).rejects.toThrow('no PNG of this')
  // the verdict is not an AI's to give
  expect(TOOLS.some((d) => d.name === 'review_say')).toBe(false)
})
