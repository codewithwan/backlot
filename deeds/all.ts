/** Everything that can be done, for the terminal (cli.ts), the Studio (studio/server) and an AI (mcp.ts). */
import type { Project } from '../build/project'
import { type Deed, fit, type Words } from './deed'
import { GIT } from './git'
import { LENS } from './lens'
import { RELEASE } from './release'
import { REVIEW } from './review'
import { VALUES } from './values'
import { VERSIONS } from './versions'
import { WINDOW } from './window'
import { WORK } from './work'

export const DEEDS: readonly Deed[] = [
  ...WORK,
  ...WINDOW,
  ...REVIEW,
  ...LENS,
  ...VALUES,
  ...GIT,
  ...RELEASE,
  ...VERSIONS,
]
export const deed = (name: string) => DEEDS.find((d) => d.name === name)
export async function doIt(p: Project, name: string, q: Words = {}, say: (l: string) => void = () => {}) {
  const d = deed(name)
  if (!d) throw new Error(`nothing here is called "${name}"`)
  return d.run(p, fit(d, q), say)
}
