# How to work on this game

- Made with Rakit. Its guide is in `node_modules/rakit/docs/`: `GAMES.md` says what the engine can draw, and what it can not.
- The Rakit tools are there through `.mcp.json`: `info` first, `look` for a picture of the running game, `things` and `film` for one thing and its movement, `set_value` for numbers, `check` before you say it works. Without them the same words work as commands: `bun run rakit look`.
- Look at every new thing from more than one side, and at every movement as a film, before you call it done.
- The world is plain three.js in `src/world/`, menus are React in `src/App.tsx`. No `<mesh>` in JSX: the engine draws objects of three.js.
- Numbers somebody may want to turn belong in `src/values.json`, and new things into `studio/index.ts`.
- Pictures are PNG, sounds MP3, models GLB.
- Never commit, push or update Rakit without being asked.
