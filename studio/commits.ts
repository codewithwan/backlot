/** What a commit says about itself: `feat(robot): it can swim`. So the next version and its list of changes come out of the commits by themselves, and
    whoever looks back finds things. Nothing but reading and sorting here: used by git, the hook and the page of the Studio. */
export const KINDS = {
  feat: 'New',
  fix: 'Put right',
  perf: 'Faster',
  refactor: 'Tidied, nothing to see',
  docs: 'Written down',
  test: 'Tests',
  build: 'Packing and versions',
  ci: 'Machines that check',
  chore: 'Housekeeping',
  style: 'Format only',
  revert: 'Taken back',
} as const
export type CommitKind = keyof typeof KINDS
export type Message = { kind: CommitKind; part: string; breaks: boolean; what: string }
const FORM = /^([a-z]+)(?:\(([\w./ -]+)\))?(!)?: (\S.*)$/
/** Longer than this is cut off in most lists. */
const MOST = 72

export function readMessage(text: string): Message | null {
  const [head, ...rest] = text.split('\n'),
    [, kind, part = '', bang, what] = FORM.exec(head) ?? []
  if (!kind || !Object.hasOwn(KINDS, kind)) return null
  return {
    kind: kind as CommitKind,
    part,
    what,
    breaks: !!bang || rest.some((l) => /^BREAKING[ -]CHANGE: /.test(l)),
  }
}
/** Why a message is not taken, or nothing. */
export function wrongWith(text: string): string | null {
  const [head, second = ''] = text.split('\n')
  // git writes these by itself
  if (/^(Merge|Revert|fixup!|squash!) /.test(head)) return null
  const m = readMessage(text)
  if (!m)
    return `a commit begins with what kind it is: "feat(robot): it can swim". Kinds: ${Object.keys(KINDS).join(', ')}`
  if (head.length > MOST)
    return `the first line has ${head.length} letters, ${MOST} is the most: put the rest below, after an empty line`
  if (m.what.endsWith('.')) return 'the first line has no full stop at its end'
  if (second.trim()) return 'an empty line comes after the first one'
  return null
}
/** The next version: something new is a step in the middle, something put right the last one. Before 1.0 nothing is promised, so a change that breaks
    saves or scripts is a step in the middle too. Null when nothing happened that a player would notice. */
export function nextVersion(now: string, all: readonly Message[]) {
  const [a, b, c] = now.split('.').map(Number)
  if (all.some((m) => m.breaks) && a > 0) return `${a + 1}.0.0`
  if (all.some((m) => m.kind === 'feat' || m.breaks)) return `${a}.${b + 1}.0`
  return all.some((m) => ['fix', 'perf', 'revert'].includes(m.kind)) ? `${a}.${b}.${c + 1}` : null
}
/** For CHANGELOG.md: what a person who plays or uses it wants to know, the rest stays in git. */
export function changesText(version: string, day: string, all: readonly Message[]) {
  const part = (title: string, of: Message[]) =>
    of.length ? [`### ${title}`, '', ...of.map((m) => `- ${m.part && `**${m.part}**: `}${m.what}`), ''] : []
  return [
    `## ${version}${day && ` (${day})`}`,
    '',
    ...part(
      'Watch out',
      all.filter((m) => m.breaks),
    ),
    ...(['feat', 'fix', 'perf'] as const).flatMap((k) =>
      part(
        KINDS[k],
        all.filter((m) => m.kind === k && !m.breaks),
      ),
    ),
  ].join('\n')
}
