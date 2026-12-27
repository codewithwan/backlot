/** Reads something again whenever a file changes or somebody comes back to the page. */
import { useEffect } from 'react'

export function useFresh(read: () => unknown) {
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>
    // many files change at once: one reading is enough for all of them
    const soon = () => {
      clearTimeout(wait)
      wait = setTimeout(read, 150)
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
}
