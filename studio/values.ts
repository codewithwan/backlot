/** Values of a game as paths. No disk in here: the page uses it as well as deeds/values.ts. */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
/** Everything that can be set, as paths. */
export function flat(v: Json, path = ''): [string, Json][] {
  if (v === null || typeof v !== 'object') return [[path, v]]
  return Object.entries(v).flatMap(([k, q]) => flat(q as Json, path ? `${path}.${k}` : k))
}
