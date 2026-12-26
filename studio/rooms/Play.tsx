/** The game as it is played, in a window of any size, and beside it the same moment from the real engine. */
import { useRef, useState } from 'react'
import { begin, useJob } from '../client'
import { Btn } from '../parts/Btn'
import { Seg } from '../parts/Chips'
import { Room } from '../parts/Room'

const SIZES = {
  fit: 'All of it',
  '1280x800': 'Laptop',
  '1024x600': 'Small laptop',
  '844x390': 'Phone',
  '2560x1080': 'Wide',
} as const
type Size = keyof typeof SIZES
export default function Play() {
  const [size, setSize] = useState<Size>('fit'),
    [real, setReal] = useState(false),
    [n, again] = useState(0),
    box = useRef<HTMLDivElement>(null),
    job = useJob(),
    [w, h] = size === 'fit' ? [0, 0] : size.split('x').map(Number),
    room = box.current,
    k = w && room ? Math.min(1, (room.clientWidth - 24) / w, (room.clientHeight - 24) / h) : 1,
    picture = job.name === 'look' ? job.picture : null
  const ask = async () => {
    if (await begin('look', { size: size === 'fit' ? '1280x800' : size, frames: 120 })) setReal(true)
  }
  return (
    <Room
      title="Play"
      badge={real ? 'the real engine' : 'in the browser'}
      tools={
        <>
          <Seg list={Object.entries(SIZES) as [Size, string][]} now={size} on={setSize} />
          <Btn press={() => (setReal(false), again(n + 1))}>Start again</Btn>
          <Btn off={job.on} press={() => (real ? setReal(false) : void ask())}>
            {job.on && job.name === 'look' ? 'Taking it…' : real ? 'Back to the game' : 'From the engine'}
          </Btn>
        </>
      }
      says={
        job.name === 'look' && job.bad
          ? job.lines.at(-1)
          : 'Click into the game to play. The engine shows what players get.'
      }
    >
      <div ref={box} className="s-play">
        {real && picture ? (
          <img src={picture} alt="The game, drawn by the engine" />
        ) : (
          <iframe
            key={n}
            title="The game"
            src="/"
            style={
              w
                ? { width: w, height: h, transform: `scale(${k})`, flex: 'none' }
                : { width: '100%', height: '100%' }
            }
          />
        )}
      </div>
    </Room>
  )
}
