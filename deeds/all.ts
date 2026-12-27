/** Everything that can be done, for the terminal (cli.ts), the Studio (studio/server) and an AI (mcp.ts). */
import type { Project } from '../build/project'
import type { Who } from '../studio/plan'
import { type Deed, fit, type Words } from './deed'
import { GIT } from './git'
import { LENS } from './lens'
import { PLAN } from './plan'
import { RELEASE } from './release'
import { REVIEW } from './review'
import { SCREENS } from './screens'
import { VALUES } from './values'
import { VERSIONS } from './versions'
import { WINDOW } from './window'
import { WORK } from './work'

export const DEEDS: readonly Deed[] = [
  ...WORK,
  ...WINDOW,
  ...PLAN,
  ...REVIEW,
  ...SCREENS,
  ...LENS,
  ...VALUES,
  ...GIT,
  ...RELEASE,
  ...VERSIONS,
]
export const deed = (name: string) => DEEDS.find((d) => d.name === name)
/** Whoever does not say who asks is not the person. */
export async function doIt(
  p: Project,
  name: string,
  q: Words = {},
  say: (l: string) => void = () => {},
  by: Who = 'claude',
) {
  const d = deed(name)
  if (!d) throw new Error(`nothing here is called "${name}"`)
  return d.run(p, fit(d, q), say, by)
}
