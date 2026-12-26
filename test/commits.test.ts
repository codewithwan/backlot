/** What a commit says about itself, and what follows from it. */
import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { project } from '../build/project'
import { doIt } from '../deeds/all'
import { sh } from '../deeds/deed'
import { changesText, nextVersion, readMessage, wrongWith } from '../studio/commits'

const read = (...all: string[]) => all.map((t) => readMessage(t)!)
test('a message says its kind, or it is not taken', () => {
  expect(readMessage('feat(robot): it can swim')).toEqual({
    ...{ kind: 'feat', part: 'robot', what: 'it can swim', breaks: false },
  })
  expect(readMessage('fix!: saves are new')?.breaks).toBe(true)
  for (const good of ['fix: the door', 'chore(release): 1.0.0', 'Merge branch a', 'feat: a\n\nbecause'])
    expect(wrongWith(good)).toBeNull()
  for (const bad of ['The door', 'feature: x', 'fix: the door.', 'feat: a\nb', `feat: ${'x'.repeat(80)}`])
    expect(wrongWith(bad)).toBeString()
})
test('the next version follows from the kinds', () => {
  expect(nextVersion('0.3.4', read('fix: a', 'docs: b'))).toBe('0.3.5')
  expect(nextVersion('0.3.4', read('fix: a', 'feat: b'))).toBe('0.4.0')
  expect(nextVersion('0.3.4', read('feat!: a'))).toBe('0.4.0')
  expect(nextVersion('1.3.4', read('fix!: a'))).toBe('2.0.0')
  expect(nextVersion('1.3.4', read('docs: a', 'test: b'))).toBeNull()
  expect(changesText('1.0.0', '', read('feat(sea): waves', 'chore: x'))).toBe(
    '## 1.0.0\n\n### New\n\n- **sea**: waves\n',
  )
})
test('a game makes its next version out of its commits', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'backlot-release-')),
    git = (...a: string[]) =>
      sh(
        ['git', '-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'commit.gpgsign=false', ...a],
        dir,
      )
  await git('init', '-b', 'main')
  await git('config', 'user.name', 't')
  await git('config', 'user.email', 't@localhost')
  writeFileSync(join(dir, 'backlot.json'), '{ "name": "A", "id": "org.a" }')
  writeFileSync(join(dir, 'package.json'), '{\n  "version": "0.1.0"\n}\n')
  const p = () => project(dir)
  await expect(doIt(p(), 'git_commit', { message: 'things' })).rejects.toThrow('begins with what kind')
  await doIt(p(), 'git_commit', { message: 'feat(robot): it can swim' })
  expect((await doIt(p(), 'release')).text).toContain('0.1.0 would become 0.2.0')
  await doIt(p(), 'release', { make: true })
  expect(p().version).toBe('0.2.0')
  expect(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8')).toContain('- **robot**: it can swim')
  expect((await git('tag')).out.trim()).toBe('v0.2.0')
  expect((await doIt(p(), 'release')).text).toContain('Nothing a player would notice')
})
