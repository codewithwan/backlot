/** Runs the file a game names as `ahead` in backlot.json: whatever takes long and is the same at every start is made here once. Started by build/pack.ts. */
const [file, game, to] = process.argv.slice(2)
await (await import(file)).default(game, to)
export {}
