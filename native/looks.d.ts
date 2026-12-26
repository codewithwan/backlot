/** Every style sheet of the game, read when it is packed. See build/pack.ts. */
declare module 'looks' {
  const sheet: import('./page/sheet').Sheet
  export default sheet
}
/** The start of a game that has none of its own, written by build/pack.ts. */
declare module 'backlot:start'
