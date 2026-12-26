# How to work on Rakit

- Read `docs/INSIDE.md` before adding a file: it says which folder may use which. `bun run check` refuses the rest.
- Nothing here may know a certain game. A wish of one game becomes something every game can use, or stays in that game.
- Everything a person or an AI can do is a deed in `deeds/`, written once. The terminal, the Studio and MCP get it from there.
- After a change to `engine/`, `native/` or `kit/`: `bun run test`, and a picture from a real game (`rakit look`), compared with the browser.
- What the engine cannot do stands honestly in `docs/GAMES.md`. Keep that list right in both directions.
- Never open a game window on somebody's screen without being asked: `look` and `check` need none.
- A new version only when asked: `docs/UPDATES.md`.
- English everywhere, plain words, no emoji.
