# How to work on Backlot

- Read `docs/INSIDE.md` before adding a file: it says which folder may use which. `bun run check` refuses the rest.
- Nothing here may know a certain game. A wish of one game becomes something every game can use, or stays in that game.
- Everything a person or an AI can do is a deed in `deeds/`, written once. The terminal, the Studio and MCP get it from there.
- After a change to `engine/`, `native/` or `kit/`: `bun run test`, and a picture from a real game (`backlot look`), compared with the browser.
- What makes a game great is in `docs/CRAFT.md`, how a person and an AI share the work in `docs/WORKING.md`. Both reach every game: keep them short and true.
- What the engine cannot do stands honestly in `docs/GAMES.md`. Keep that list right in both directions.
- Never open a game window on somebody's screen without being asked: `look` and `check` need none.
- After a change to what is drawn: `bun cli.ts look` in `examples/gallery`, beside the same in a browser. Both have to be the same picture.
- Commits say their kind: `feat(kit): ...`, `fix(studio): ...`, `docs: ...`. The parts are the folders. A hook refuses the rest: `docs/WORKING.md`.
- A new version only when asked: `docs/UPDATES.md`.
- English everywhere, plain words, no emoji.
