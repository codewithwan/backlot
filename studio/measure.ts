/** What can be measured about a screen without having taste: does everything lie in the window, is it large enough, does nothing cover anything else.
    A script for the page of a game: `measure()` gives back what is wrong in words, `fits('shop')` stops a walk with it. */

/** Shortest side of a button, and height of a line of text, in points. Below that a finger misses it and nobody reads it. */
export const LEAST = { button: 24, text: 9, words: 90 }
export const MEASURE = `
globalThis.measure ??= () => {
  const shown = (e) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    },
    name = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30),
    wrong = [],
    all = [...document.querySelectorAll('button')].filter(shown).map((e) => ({ name: name(e), r: e.getBoundingClientRect() })),
    round = (r) => Math.round(r.width) + 'x' + Math.round(r.height)
  for (const { name, r } of all) {
    if (!name) wrong.push('a button of ' + round(r) + ' says nothing: give it words or an aria-label')
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) wrong.push('"' + name + '" lies outside the window')
    if (Math.min(r.width, r.height) < ${LEAST.button}) wrong.push('"' + name + '" is too small for a finger: ' + round(r))
  }
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left),
        h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (w > 0 && h > 0 && w * h > 0.22 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) wrong.push('"' + a.name + '" lies on "' + b.name + '"')
    }
  })
  let words = 0
  for (const e of document.querySelectorAll('h1, h2, h3, p, span, small, b, em, kbd, button')) {
    const text = (e.textContent || '').trim(),
      r = e.getBoundingClientRect()
    if (!text || e.children.length || !shown(e)) continue
    // whatever lies outside as a whole is put away there
    if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue
    words += text.split(/\\s+/).length
    if (r.height < ${LEAST.text}) wrong.push('"' + text.slice(0, 30) + '" is too small to read: ' + r.height.toFixed(1) + ' points high')
    else if (r.left < -2 || r.right > innerWidth + 2) wrong.push('"' + text.slice(0, 30) + '" runs out of the window')
  }
  if (words > ${LEAST.words}) wrong.push(words + ' words on one screen: nobody reads that')
  return [...new Set(wrong)]
};
globalThis.fits ??= (screen) => {
  const wrong = measure()
  if (wrong.length) throw new Error(screen + ' at ' + innerWidth + 'x' + innerHeight + ': ' + wrong.join('; '))
};
`
const SAYS = 'measured: '
/** Tells it once, when the way to a screen was gone and it has settled. */
export const TELL = `{
  const go = globalThis.test
  let since = 0
  globalThis.test = (n) => {
    go(n)
    if (globalThis.arrived && since++ === 20) for (const w of measure()) console.log('${SAYS}' + w)
  }
}`
export const faultsIn = (out: string) =>
  out.split('\n').flatMap((l) => (l.includes(SAYS) ? [l.slice(l.indexOf(SAYS) + SAYS.length).trim()] : []))
