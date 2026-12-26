/** Where things are kept between games: files in our own engine, the browser's own storage while working on it. Both answer to the same name:
    letters, digits, dots and dashes, 40 at most. The engine writes beside the old file first and keeps the one before. */
export function save(name: string, value: unknown) {
  try {
    localStorage.setItem(name, JSON.stringify(value))
  } catch {
    /* full or blocked: the game goes on */
  }
}
/** What was saved, or nothing when it is missing or broken. */
export function load<T>(name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(name) || 'null')
  } catch {
    return null
  }
}
