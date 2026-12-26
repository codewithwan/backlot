/** What changed since the last commit, and keeping it. Everything goes through deeds/git.ts, which has nothing that can lose work. */
import { useCallback, useEffect, useState } from 'react'
import type { Changed, Commit, State } from '../../deeds/git'
import { act } from '../client'
import { readMessage, wrongWith } from '../commits'
import { Badge, Btn, Empty, Note } from '../parts/Btn'
import { Group, Row, Sub } from '../parts/Groups'
import type { RoomProps } from '../parts/Room'
import { TextArea, TextBox } from '../parts/Text'

type Git = { state: State; log: Commit[]; branches: string[] }
/** Lines of a diff, each in its colour. */
export function Diff({ text }: { text: string }) {
  const kind = (l: string) =>
    /^(diff|index|---|\+\+\+|new file|deleted|similarity|rename)/.test(l)
      ? 'is-head'
      : l.startsWith('@@')
        ? 'is-place'
        : l.startsWith('+')
          ? 'is-new'
          : l.startsWith('-')
            ? 'is-gone'
            : ''
  return (
    <pre className="s-diff">
      {text.split('\n').map((l, i) => (
        <span key={i} className={kind(l)}>{`${l}\n`}</span>
      ))}
    </pre>
  )
}
type Pick = {
  files: Changed[]
  now: string
  out: Set<string>
  see: (f: string) => void
  flip: (f: string) => void
}
const Changes = ({ files, now, out, see, flip }: Pick) => (
  <div className="lu-scroll lu-list">
    {files.map(({ file, how }) => (
      <div key={file} className="s-change">
        <button
          type="button"
          className="s-tick"
          role="checkbox"
          aria-checked={!out.has(file)}
          aria-label={`Keep ${file}`}
          onClick={() => flip(file)}
        />
        <button
          type="button"
          className={'lu-item' + (file === now ? ' is-on' : '')}
          onClick={() => see(file)}
        >
          <span>{file.split('/').at(-1)}</span>
          <small className={how === 'both' ? 'is-bad' : ''}>{how}</small>
        </button>
      </div>
    ))}
    {!files.length && <Empty>Nothing changed since the last commit.</Empty>}
  </div>
)
type Go = (name: string, q?: object) => Promise<boolean>
function Branches({ git, busy, go }: { git: Git | null; busy: boolean; go: Go }) {
  const [branch, setBranch] = useState('')
  return (
    <Group id="git/branches" name="Branches" count={git?.branches.length} shut>
      {git?.branches.map((b) => (
        <Btn
          key={b}
          wide
          on={b === git?.state.branch}
          off={busy}
          press={() => void go('git_branch', { to: b })}
        >
          {b}
        </Btn>
      ))}
      <Sub>A new one from here</Sub>
      <TextBox
        aria-label="Name of the new branch"
        placeholder="its-name, then Enter"
        value={branch}
        onChange={(e) => setBranch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && branch)
            void go('git_branch', { to: branch }).then((ok) => ok && setBranch(''))
        }}
      />
    </Group>
  )
}
/** Its kind as a badge, then the part, then what is different. */
function What({ of }: { of: string }) {
  const m = readMessage(of)
  if (!m) return <span>{of}</span>
  return (
    <span data-lu-tip={of}>
      <Badge how={m.kind === 'feat' ? 'good' : m.kind === 'fix' ? 'bad' : undefined}>{m.kind}</Badge>{' '}
      {m.part && `${m.part}: `}
      {m.what}
    </span>
  )
}
const Commits = ({ log, now, see }: { log?: Commit[]; now?: string; see: (id: string) => void }) => (
  <Group id="git/log" name="Commits" count={log?.length}>
    {log?.map((c) => (
      <button
        key={c.id}
        type="button"
        className={'lu-item s-commit' + (c.id === now ? ' is-on' : '')}
        onClick={() => see(c.id)}
      >
        <What of={c.what} />
        <small>{c.when}</small>
      </button>
    ))}
    {!log?.length && <Note>Nothing was committed yet.</Note>}
  </Group>
)
/** Reads everything again whenever a file changes or somebody comes back to the page. */
function useRepository() {
  const [git, set] = useState<Git | null>(null),
    [says, say] = useState(''),
    read = useCallback(async () => {
      try {
        const [a, b, c] = await Promise.all([act('git_state'), act('git_log'), act('git_branch')])
        set({
          ...{ state: a.data as State, log: b.data as Commit[] },
          branches: (c.data as { list: string[] }).list,
        })
      } catch (e) {
        say(String((e as Error).message))
      }
    }, [])
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>
    const soon = () => {
      clearTimeout(wait)
      wait = setTimeout(() => void read(), 400)
    }
    void read()
    addEventListener('focus', soon)
    import.meta.hot?.on('backlot:changed', soon)
    return () => {
      clearTimeout(wait)
      removeEventListener('focus', soon)
      import.meta.hot?.off('backlot:changed', soon)
    }
  }, [read])
  return { git, says, say, read }
}
export function useGit(): RoomProps {
  const { git, says, say, read } = useRepository(),
    [out, setOut] = useState(new Set<string>()),
    [now, see] = useState<{ file?: string; commit?: string }>({}),
    [text, setText] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    files = git?.state.files ?? [],
    kept = files.filter((f) => !out.has(f.file)).map((f) => f.file),
    file = now.commit ? '' : (files.find((f) => f.file === now.file)?.file ?? files[0]?.file ?? '')
  useEffect(() => {
    if (!file && !now.commit) return setText('')
    act('git_diff', now.commit ? { commit: now.commit } : { file }).then(
      (a) => setText(a.text),
      (e) => setText(e.message),
    )
  }, [file, now.commit, git])
  const go = async (name: string, q = {}) => {
    setBusy(true)
    try {
      say((await act(name, q)).text)
      see({})
      return true
    } catch (e) {
      say(String((e as Error).message))
      return false
    } finally {
      setBusy(false)
      void read()
    }
  }
  const { state } = git ?? {},
    wrong = wrongWith(message.trim()),
    commit = async () => {
      if (await go('git_commit', { message, files: kept })) setMessage('')
    }
  return {
    title: now.commit ? `Commit ${now.commit}` : file || 'Git',
    badge: state?.branch,
    says,
    left: (
      <Changes
        {...{ files, out, now: file }}
        see={(f) => see({ file: f })}
        flip={(f) => {
          const next = new Set(out)
          if (!next.delete(f)) next.add(f)
          setOut(next)
        }}
      />
    ),
    right: {
      close: () => see({}),
      other: (
        <>
          <Group id="git/keep" name="Keep this" count={kept.length}>
            <TextArea
              aria-label="What changed"
              placeholder="feat(robot): it can swim"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            {message.trim() && wrong && <Note>{wrong}</Note>}
            <Btn wide kind="main" off={busy || !!wrong || !kept.length} press={() => void commit()}>
              {`Commit ${kept.length} ${kept.length === 1 ? 'file' : 'files'}`}
            </Btn>
            <Btn wide off={busy || !kept.length} press={() => void go('git_aside', { files: kept })}>
              Put them aside
            </Btn>
            <Btn wide kind="quiet" off={busy} press={() => void go('git_aside', { back: true })}>
              Take back what is aside
            </Btn>
          </Group>
          <Group id="git/others" name="With others">
            <Row name="Where">{state?.remote?.replace(/^https:\/\/|\.git$/g, '') ?? 'nowhere yet'}</Row>
            <Row name="To push">{state?.up ? state.ahead : 'all of it'}</Row>
            <Row name="To pull">{state?.behind ?? 0}</Row>
            <Btn wide off={busy || !state?.remote} press={() => void go('git_push')}>
              Push
            </Btn>
            <Btn wide off={busy || !state?.up} press={() => void go('git_pull')}>
              Pull
            </Btn>
          </Group>
          <Branches {...{ git, busy, go }} />
          <Commits log={git?.log} now={now.commit} see={(commit) => see({ commit })} />
        </>
      ),
    },
    page: true,
    children: text ? (
      <Diff text={text} />
    ) : (
      <Empty>{git ? 'Everything is kept.' : <Badge>Reading…</Badge>}</Empty>
    ),
  }
}
