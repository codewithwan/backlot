/** The page /studio, see server/plugin.ts. */
import { createRoot } from 'react-dom/client'
import shown, { game } from 'virtual:backlot-studio'
import { Studio } from './Studio'

createRoot(document.getElementById('root')!).render(<Studio shown={shown} name={game.name} />)
