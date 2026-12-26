/** Is it right, the finished app, and which Backlot it is made with. */
import { useCallback, useEffect, useState } from 'react'
import { act, begin, useJob } from '../client'
import { Badge, Btn, Empty, Note } from '../parts/Btn'
import { Group, Row } from '../parts/Groups'
import type { RoomProps } from '../parts/Room'

type Seen = { size: string; file: string; at: number }
type App = { name: string; mb: number; at: number }
type Info = {
  name: string
  id: string
  version: string
  backlot: string
  assets: number
  apps: App[]
  pictures: Seen[]
}
type Versions = { now: string; newest: string; isNew: boolean }
const JOBS = [
  ['check', 'Check', 'Types, and a walk through the game at four window sizes'],
  ['test', 'Test', 'The tests of the game'],
  ['build', 'Build the app', 'For this kind of computer'],
] as const
const Pictures = ({ list = [] }: { list?: Seen[] }) => (
  <div className="s-walk">
    {list.map(({ size, file, at }) => (
      <figure key={size}>
        <img
          src={`/__backlot/picture?file=${encodeURIComponent(file)}&at=${at}`}
          alt={`The last walk at ${size}`}
        />
        <figcaption>{size}</figcaption>
      </figure>
    ))}
  </div>
)

export function useBuild(): RoomProps {
  const [info, setInfo] = useState<Info | null>(null),
    [versions, setVersions] = useState<Versions | null>(null),
    [wrong, say] = useState(''),
    job = useJob(),
    read = useCallback(() => {
      act('info').then(
        (a) => setInfo(a.data as Info),
        (e) => say(e.message),
      )
    }, [])
  useEffect(read, [read, job.on])
  const look = () =>
    act('versions').then(
      (a) => (say(''), setVersions(a.data as Versions)),
      (e) => say(e.message),
    )
  /** Our own engine in a window that plays every change. */
  const window = (close: boolean) =>
    void act('window', close ? { close } : {}).then(
      (a) => say(a.text),
      (e) => say(e.message),
    )
  return {
    title: 'Build',
    badge: job.on ? `${job.name} is going on` : undefined,
    says: wrong,
    page: true,
    right: {
      close: () => {},
      other: (
        <>
          <Group id="build/game" name="The game">
            <Row name="Version">{info?.version ?? ''}</Row>
            <Row name="Id">{info?.id ?? ''}</Row>
            <Row name="Pictures and sounds">{`${(info?.assets ?? 0).toFixed(1)} MB`}</Row>
          </Group>
          <Group id="build/apps" name="Finished apps" count={info?.apps.length}>
            {info?.apps.map((a) => (
              <Row key={a.name} name={a.name}>{`${a.mb.toFixed(1)} MB`}</Row>
            ))}
            {!info?.apps.length && <Note>None yet.</Note>}
          </Group>
          <Group id="build/backlot" name="Backlot">
            <Row name="Used here">{info?.backlot ?? ''}</Row>
            {versions && <Row name="Newest">{versions.newest}</Row>}
            <Btn wide press={() => void look()}>
              Is there a newer one?
            </Btn>
            {versions?.isNew && (
              <Btn wide kind="main" off={job.on} press={() => void begin('update')}>
                {`Update to ${versions.newest}`}
              </Btn>
            )}
            {versions && !versions.isNew && <Note>This is the newest.</Note>}
          </Group>
        </>
      ),
    },
    children: (
      <>
        <div className="s-jobs">
          {JOBS.map(([name, title, about]) => (
            <div key={name}>
              <Btn kind={name === 'build' ? 'main' : undefined} off={job.on} press={() => void begin(name)}>
                {title}
              </Btn>
              <Note>{about}</Note>
            </div>
          ))}
          <div>
            <Btn press={() => window(false)}>Play in the engine</Btn>
            <Btn kind="quiet" press={() => window(true)}>
              Close it
            </Btn>
            <Note>A window of its own, where every change plays at once</Note>
          </div>
        </div>
        {job.name && (
          <h3>
            {job.name}{' '}
            <Badge how={job.on ? undefined : job.bad ? 'bad' : 'good'}>
              {job.on ? 'working' : job.bad ? 'not right' : 'done'}
            </Badge>
          </h3>
        )}
        {job.name ? (
          <pre className="s-log">{job.lines.join('\n')}</pre>
        ) : (
          <Empty>Nothing was started yet.</Empty>
        )}
        {!!info?.pictures.length && <h3>The last walk</h3>}
        <Pictures list={info?.pictures} />
      </>
    ),
  }
}
