import { MEASURE } from './measure'

/** What a script that plays a game can do without knowing anything about its page: `press('Play')`, `key('KeyW', true)`,
    `fits('shop')`. */
export const HELP = `
globalThis.press ??= (words) => {
  const all = [...document.querySelectorAll('button')],
    b = all.find((e) => (e.textContent || e.getAttribute('aria-label') || '').trim() === words)
  if (!b) throw new Error('no button "' + words + '", only: ' + all.map((e) => e.textContent.trim()).join(', '))
  b.click()
};
${MEASURE}
globalThis.key ??= (code, down) => input('key', code, down, false);
`
/** The same in a browser, which has no `input` of ours: a key is an event there. */
export const IN_PAGE = `
globalThis.key = (code, down) => {
  const key = code === 'Space' ? ' ' : code.replace(/^Key(.)$/, (_, c) => c.toLowerCase()).replace(/^Digit/, '')
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key, bubbles: true, cancelable: true }))
};
${HELP}`
