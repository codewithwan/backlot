/** A new game out of another one: everything it is made of, and nothing of its life. */
import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { rename } from '../build/example'
import { fill, fillFrom } from '../build/new'
import { project } from '../build/project'

const home = mkdtempSync(join(tmpdir(), 'backlot-example-')),
  from = join(home, 'moon ball'),
  put = (f: string, text: string) => {
    mkdirSync(dirname(join(from, f)), { recursive: true })
    writeFileSync(join(from, f), text)
  },
  git = (...a: string[]) => Bun.spawnSync(['git', ...a], { cwd: from })
fill(from, 'Moon Ball', 'nowhere')
put('src/more.ts', `export const says = 'Moon Ball', id = 'game.moonball', other = 'Moon Balloon'\n`)
put('review.json', '[]')
put('plan.json', '[]')
put('CHANGELOG.md', '## 3.0.0')
put('.env', 'KEY=secret')
put('private.txt', 'not for git')
put('.gitignore', `${readFileSync(join(from, '.gitignore'), 'utf8')}private.txt\n`)
put('.backlot/look/a.png', 'x')
put('node_modules/x/index.js', 'x')

function look(to: string) {
  const p = project(to),
    has = (f: string) => existsSync(p.at(f)),
    read = (f: string) => readFileSync(p.at(f), 'utf8')
  expect([p.s.name, p.s.id, p.version]).toEqual(["Sun & Co's", 'game.suncos', '0.1.0'])
  expect(JSON.parse(read('package.json'))).toMatchObject({
    name: 'sun-co-s',
    dependencies: { backlot: 'there' },
  })
  expect(read('src/more.ts')).toBe(
    `export const says = 'Sun & Co’s', id = 'game.suncos', other = 'Moon Balloon'\n`,
  )
  expect(read('src/App.tsx')).toContain('Sun & Co’s')
  expect(readFileSync(p.at('icon.png'))).toEqual(readFileSync(join(from, 'icon.png')))
  for (const f of [
    '.githooks/commit-msg',
    '.mcp.json',
    '.claude/skills/craft/SKILL.md',
    'studio/screens.json',
  ])
    expect(has(f)).toBe(true)
  for (const f of ['review.json', 'plan.json', 'CHANGELOG.md', '.env', '.git', '.backlot', 'node_modules'])
    expect([f, has(f)]).toEqual([f, false])
  return has
}
test('it comes along with or without git, and what git leaves out stays behind', () => {
  const told = fillFrom(from, join(home, 'one'), "Sun & Co's", 'there')
  expect(told).toContain('src/more.ts')
  expect(look(join(home, 'one'))('private.txt')).toBe(true)
  git('init', '-q')
  git('add', '-A')
  fillFrom(from, join(home, 'two'), "Sun & Co's", 'there')
  expect(look(join(home, 'two'))('private.txt')).toBe(false)
  // the one it was made from is as it was
  expect(project(from).s.name).toBe('Moon Ball')
})
test('only a game can be an example, and not into itself', () => {
  expect(() => fillFrom(home, join(home, 'three'), 'x', 'y')).toThrow('no backlot.json')
  expect(() => fillFrom(from, join(from, 'inside'), 'x', 'y')).toThrow('cannot lie inside')
})
test('a name that is also a word of the code is only changed where it is said', () => {
  const as = (text: string, file: string) =>
    rename(text, file, { name: 'Ball', id: 'game.ball' }, { name: 'Sun', id: 'game.sun' })
  expect(as(`class Ball {} const a = 'Ball', b = <h1>Ball</h1>, c = Ball`, 'a.tsx')).toBe(
    `class Ball {} const a = 'Sun', b = <h1>Sun</h1>, c = Ball`,
  )
  expect(as('Ball is a game. Balls are not. game.ball', 'README.md')).toBe(
    'Sun is a game. Balls are not. game.sun',
  )
})
