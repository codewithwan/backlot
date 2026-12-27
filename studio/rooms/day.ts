/** When something was, short: this year needs no year. */
export function day(at: string | number) {
  const d = new Date(at),
    old = d.getFullYear() !== new Date().getFullYear()
  return d.toLocaleString('en-GB', {
    ...{ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
    ...(old && { year: 'numeric' }),
  })
}
