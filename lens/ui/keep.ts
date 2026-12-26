/** Small things a panel remembers, also after the page was loaded again: which groups are open, which side is shut. */
const KEY = 'lens.ui'
let all: Record<string, unknown> | null = null
function read() {
  if (all) return all
  try {
    all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
  } catch {
    all = {}
  }
  return all
}
export function kept<T>(name: string, first: T): T {
  const v = read()[name]
  return v === undefined ? first : (v as T)
}
export function keep(name: string, v: unknown) {
  read()[name] = v
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // no room, or not allowed: it is forgotten with the page
  }
}
