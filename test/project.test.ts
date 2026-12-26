/** A game from nothing: made, packed, its forms filled in, its icons read, its values set, its history kept. The engine itself is not needed. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { forms } from '../build/bundle'
import { ico, icns, sizeOf } from '../build/icons'
import { due } from '../build/move'
import { fill } from '../build/new'
import { pack } from '../build/pack'
import { type Project, project, BACKLOT } from '../build/project'
import { unlike } from '../build/walk'
import { doIt } from '../deeds/all'
import { type State, readState } from '../deeds/git'

const root = join(mkdtempSync(join(tmpdir(), 'backlot-')), 'my game')
let p: Project
const git = (...a: string[]) =>
  Bun.spawnSync(['git', '-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...a], { cwd: root })
beforeAll(() => {
  // whoever runs this may not have said who they are
  for (const who of ['AUTHOR', 'COMMITTER']) {
    process.env[`GIT_${who}_NAME`] = 't'
    process.env[`GIT_${who}_EMAIL`] = 't@t.invalid'
  }
  fill(root, "Moss & Co's", 'nowhere')
  mkdirSync(join(root, 'node_modules'))
  for (const n of ['react', 'react-dom', 'three', 'scheduler'])
    symlinkSync(join(BACKLOT, 'node_modules', n), join(root, 'node_modules', n))
  symlinkSync(BACKLOT, join(root, 'node_modules/backlot'))
  p = project(root)
  git('init', '-q', '-b', 'main')
  git('add', '-A')
  git('commit', '-qm', 'one')
})
afterAll(() => {
  for (const who of ['AUTHOR', 'COMMITTER'])
    for (const what of ['NAME', 'EMAIL']) delete process.env[`GIT_${who}_${what}`]
})
describe('a new game', () => {
  test('has its name everywhere, and an id of its own', () => {
    expect(p.s.name).toBe("Moss & Co's")
    expect(p.s.id).toBe('game.mosscos')
    expect(p.short).toBe('moss-co-s')
    expect(readFileSync(p.at('src/App.tsx'), 'utf8')).toContain('Moss & Co’s')
  })
  test('is packed into one script, with who it is beside it', async () => {
    const to = join(p.out, 'game/game.js')
    expect(await pack(p, to)).toBeGreaterThan(200_000)
    expect(readFileSync(join(p.out, 'game/about.txt'), 'utf8')).toContain("name: Moss & Co's\n")
    expect(readFileSync(to, 'utf8')).not.toContain('import.meta.hot')
  })
  test('fills in the forms, and nothing in its texts can break out of them', () => {
    const f = forms({ ...p, s: { ...p.s, about: 'one\nExec=evil "two"', network: 'a < b' } })
    expect(f('app.desktop')).toContain('Comment=one Exec=evil  two')
    expect(f('app.desktop').match(/^Exec=/gm)).toHaveLength(1)
    expect(f('Info.plist')).toContain('<string>a &lt; b</string>')
    for (const n of ['Info.plist', 'app.desktop', 'install.sh']) expect(f(n)).not.toMatch(/\{[A-Z]+\}/)
  })
  test('has an icon every system can read', () => {
    const png = readFileSync(p.at('icon.png'))
    expect(sizeOf(png)).toEqual([1024, 1024])
    expect(icns([png]).readUInt32BE(4)).toBe(png.length + 16)
    expect(() => ico([png])).toThrow('256')
  })
})
describe('its values', () => {
  const set = (path: string, value: unknown) => doIt(p, 'set_value', { path, value })
  test('change to another of the same kind, and to nothing else', async () => {
    await set('robot.speed', 8)
    expect(JSON.parse(readFileSync(p.at('src/values.json'), 'utf8')).robot.speed).toBe(8)
    for (const [path, value] of [
      ['robot.speed', 'fast'],
      ['robot.colour', 'red'],
      ['robot.wings', 2],
      ['__proto__.x', 1],
      ['robot', { speed: 1 }],
    ] as const)
      await expect(set(path, value)).rejects.toThrow()
    await expect(doIt(p, 'set_value', { file: '../secret.json', path: 'a', value: 1 })).rejects.toThrow(
      'not among',
    )
  })
})
describe('git', () => {
  const state = async () => (await doIt(p, 'git_state')).data as State
  test('keeps what was named, and leaves the rest', async () => {
    writeFileSync(p.at('a file.txt'), 'hello\n')
    writeFileSync(p.at('b.txt'), 'there\n')
    expect((await state()).files.map((f) => f.file)).toContain('a file.txt')
    expect((await doIt(p, 'git_diff', { file: 'a file.txt' })).text).toContain('+hello')
    await doIt(p, 'git_commit', { message: 'fix: -m odd "words" $HOME', files: ['a file.txt'] })
    expect((await doIt(p, 'git_log', { many: 1 })).text).toContain('-m odd "words" $HOME')
    expect((await state()).files.map((f) => f.file)).toContain('b.txt')
  })
  test('puts aside and takes back, and nothing is lost', async () => {
    const before = (await state()).files.length
    await doIt(p, 'git_aside')
    expect((await state()).files).toEqual([])
    expect(existsSync(p.at('b.txt'))).toBe(false)
    await doIt(p, 'git_aside', { back: true })
    expect((await state()).files).toHaveLength(before)
  })
  test('goes to a new branch and back; an option is no name', async () => {
    await doIt(p, 'git_branch', { to: 'try/this' })
    expect((await state()).branch).toBe('try/this')
    await doIt(p, 'git_branch', { to: 'main' })
    for (const to of ['--force', 'a..b', 'x y']) await expect(doIt(p, 'git_branch', { to })).rejects.toThrow()
    await expect(doIt(p, 'git_diff', { file: '/etc/hosts' })).rejects.toThrow('has not changed')
  })
  test('sends commits to where they belong, and takes others over', async () => {
    const away = `${root} away.git`
    Bun.spawnSync(['git', 'init', '-q', '--bare', away])
    git('remote', 'add', 'origin', away)
    await doIt(p, 'git_push')
    const s = await state()
    expect([s.up, s.ahead, s.behind]).toEqual(['origin/main', 0, 0])
    expect((await doIt(p, 'git_pull')).text).toContain('up to date')
  })
  test('reads what git says about names with blanks, renames and quarrels', () => {
    const s = readState(
      [
        '# branch.head main',
        '# branch.ab +2 -1',
        '1 .M N... 100644 100644 100644 a b my file.ts',
        '2 R. N... 100644 100644 100644 a b R100 new.ts',
        'old.ts',
        'u UU N... 1 2 3 4 a b c both.ts',
        '? fresh.ts',
      ].join('\0'),
    )
    expect(s.files.map((f) => `${f.how} ${f.file}`)).toEqual([
      ...['changed my file.ts', 'renamed new.ts', 'both both.ts', 'new fresh.ts'],
    ])
    expect([s.ahead, s.behind]).toEqual([2, 1])
  })
})
test('an update brings a game along version by version', () => {
  expect(due(['0.10.0.ts', '0.2.0.ts', '0.3.1.ts', 'notes.md'], '0.2.0')).toEqual(['0.3.1', '0.10.0'])
})
test('a picture that changed a little is the same, one that lost a corner is not', () => {
  expect(unlike('808080', '828080')).toBe('')
  expect(unlike('808080', '80ff80')).toContain('different')
})
