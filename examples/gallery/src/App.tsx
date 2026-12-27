import { View } from 'backlot'
import { useEffect, useMemo } from 'react'
import { Gallery } from './world'

export default function App() {
  const world = useMemo(() => new Gallery(), [])
  useEffect(() => void world.load(), [world])
  return (
    <main style={{ position: 'fixed', inset: 0 }}>
      <View world={world} open={42} glow={0.35} corners={0.3} tone={0.5} />
    </main>
  )
}
