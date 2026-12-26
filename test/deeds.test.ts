/** One list of what can be done, three doors: the terminal, the Studio and an AI. */
import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { read } from '../cli'
import { DEEDS, deed } from '../deeds/all'
import { fit, schema } from '../deeds/deed'
import { later, news, point } from '../deeds/versions'
import { follow } from '../build/cache'
import { settings } from '../lens/serve'
import { answer, tool } from '../mcp'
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
  expect((await say('tools/list')).result.tools).toHaveLength(DEEDS.length)
  expect((await say('tools/call', { name: 'rm' })).error.code).toBe(-32602)
  const r = (await say('tools/call', { name: 'info' })).result
  expect([r.isError, r.content[0].text]).toEqual([true, expect.stringContaining('rakit.json')])
})
test('Lens finds the Studio by itself, and a page of its own where a game names one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rakit-lens-')),
    own = { dir: '.', start: 'x {port}', page: '/#own' }
  expect(() => settings(dir)).toThrow('no lens.json')
  writeFileSync(join(dir, 'rakit.json'), '{}')
  expect(settings(dir).page).toBe('/studio#film')
  writeFileSync(join(dir, 'rakit.json'), JSON.stringify({ lens: own }))
  expect(settings(dir)).toEqual(own)
})
test('the copy Bun keeps of Rakit is told once to bring new versions along, and no other is touched', async () => {
  const cache = mkdtempSync(join(tmpdir(), 'rakit-cache-')),
    bare = (name: string, url: string) => {
      const at = join(cache, name)
      Bun.spawnSync(['git', 'init', '--quiet', '--bare', at])
      Bun.spawnSync(['git', '-C', at, 'config', 'remote.origin.url', url])
      return () => readFileSync(join(at, 'config'), 'utf8')
    },
    mine = bare('1.git', 'https://x.test/rakit.git'),
    other = bare('2.git', 'https://x.test/other.git'),
    before = other()
  expect(await follow('git+https://x.test/rakit.git', cache, cache)).toBe(true)
  expect(mine()).toContain('+refs/tags/*:refs/tags/*')
  expect(await follow('git+https://x.test/rakit.git', cache, cache)).toBe(false)
  expect(other()).toBe(before)
})
test('versions are numbers, not letters; the news is only what is new', () => {
  expect(later('0.10.0', '0.9.9')).toBe(true)
  expect(later('0.2.0', '0.2.0')).toBe(false)
  const text = '# Changes\n\n## 0.3.0\nc\n\n## 0.2.0\nb\n\n## 0.1.0\na\n'
  expect(news(text, '0.1.0', '0.2.0')).toBe('## 0.2.0\nb')
  expect(
    JSON.parse(point('{"name":"g","dependencies":{"three":"1","rakit":"x"}}', 'git+y', '0.2.0')),
  ).toEqual({
    ...{ name: 'g', dependencies: { three: '1', rakit: 'git+y#v0.2.0' } },
  })
})
test('every room of the Studio has an address that leads back to it', () => {
  for (const [room] of ROOMS) expect(readPlace(writePlace({ room, id: '', moment: '' })).room).toBe(room)
  const at = { room: 'film' as const, id: 'a b', moment: 'x/y' }
  expect(readPlace(writePlace(at))).toEqual(at)
  expect(readPlace('#what/ever').room).toBe('things')
})
