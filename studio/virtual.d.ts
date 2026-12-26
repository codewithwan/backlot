/** Written by studio/server/plugin.ts from the rakit.json of a game. */
declare module 'virtual:rakit-studio' {
  const shown: import('./thing').Shown
  export default shown
  export const game: { name: string; short: string; values: string[] }
}
