/** Keys for a whole page. What somebody types into a field, or does with a slider, is meant for that. */
const OWN = 'input, textarea, [contenteditable], [role=slider], [role=combobox], [role=listbox]'
export type Keys = Record<string, (e: KeyboardEvent) => void>
/** By the name of the key, as `ArrowUp`, `/` or ` `. Space always belongs to the page, also right after a button was pressed; Enter presses. */
export function keys(map: () => Keys, at: Window | HTMLElement = window) {
  const down = (e: Event) => {
    const k = e as KeyboardEvent,
      to = map()[k.key]
    if (!to || k.metaKey || k.ctrlKey || k.altKey || (k.target as HTMLElement).closest?.(OWN)) return
    k.preventDefault()
    to(k)
  }
  at.addEventListener('keydown', down)
  return () => at.removeEventListener('keydown', down)
}
