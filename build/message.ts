/** The hook `commit-msg` of git asks this whether a message is right: bun build/message.ts <file>. Set up by `git config core.hooksPath .githooks`,
    which `bun install` does in every game. */
import { readFileSync } from 'node:fs'
import { wrongWith } from '../studio/commits'

const text = readFileSync(process.argv[2], 'utf8')
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join('\n')
    .trim(),
  wrong = wrongWith(text)
if (wrong) {
  console.error(`Not committed: ${wrong}`)
  process.exit(1)
}
