/** What is measured about a screen: a page of a few boxes is enough for it. */
import { expect, test } from 'bun:test'
import { faultsIn, MEASURE } from '../studio/measure'

type Box = {
  text: string
  at: [x: number, y: number, w: number, h: number]
  button?: boolean
  label?: string
}
function measured(boxes: Box[]): string[] {
  const all = boxes.map(({ text, at: [left, top, width, height], button, label }) => ({
      ...{ button, textContent: text, children: [], getAttribute: () => label ?? null },
      getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }),
    })),
    page = { querySelectorAll: (q: string) => (q === 'button' ? all.filter((b) => b.button) : all) }
  return new Function(
    'document',
    'innerWidth',
    'innerHeight',
    'globalThis',
    `${MEASURE}\nreturn globalThis.measure()`,
  )(page, 800, 400, {})
}
test('a good screen has nothing to say', () => {
  expect(
    measured([
      { text: 'Play', at: [10, 10, 120, 40], button: true },
      { text: '', label: 'Back', at: [10, 60, 40, 40], button: true },
    ]),
  ).toEqual([])
})
test('outside, too small, on top of each other, and without a name', () => {
  const said = measured([
    { text: 'Shop', at: [760, 10, 120, 40], button: true },
    { text: 'Tiny', at: [10, 10, 40, 12], button: true },
    { text: 'One', at: [100, 100, 100, 40], button: true },
    { text: 'Two', at: [120, 110, 100, 40], button: true },
    { text: '', at: [300, 300, 40, 40], button: true },
  ]).join('\n')
  for (const words of [
    '"Shop" lies outside',
    '"Tiny" is too small for a finger',
    '"One" lies on "Two"',
    'says nothing',
  ])
    expect(said).toContain(words)
})
test('text nobody can read, and text that was put away', () => {
  const said = measured([
    { text: 'small print', at: [10, 10, 60, 6] },
    { text: 'parked', at: [-900, 10, 60, 16] },
  ])
  expect(said).toEqual(['"small print" is too small to read: 6.0 points high'])
})
test('it is found again in what the engine prints', () => {
  expect(faultsIn('ready\n[log] measured: "A" lies on "B"\nway done')).toEqual(['"A" lies on "B"'])
})
