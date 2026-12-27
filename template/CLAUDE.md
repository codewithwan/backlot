# How to work on this game

The person says what they want, looks at it in the Studio and says "good" or "not yet". Everything else is yours: code, numbers, films, checks, commits.

- **Start** with the tools `info`, `plan_read` and `review_read`. What the person called "not yet" comes before anything new.
- **Every wish** of the person becomes a card with `plan_add`, in their own words, before it is made.
- **Before** you make something that can be seen, heard or felt: the skill `craft`. **After** it: the skill `finish`.
- Look at every new thing from more than one side, and at every movement as a film, before you put it up.

## Style

(Three lines that everything follows: shapes, colours, light. Agree on them with the person, then write them here.)

## Where things are

- The Backlot tools come through `.mcp.json`. Without them the same words are commands: `bun run backlot look`.
- The world is plain three.js in `src/world/`, menus are React in `src/App.tsx`. No `<mesh>` in JSX: the engine draws objects of three.js.
- Numbers and colours somebody may want to turn belong into `src/values.json`, every new thing into `studio/index.ts`, every new screen or menu into `studio/screens.json`.
- Pictures are PNG, sounds MP3, models GLB. What the engine can draw, and what it can not: `node_modules/backlot/docs/GAMES.md`.

## Rules

- Commits say their kind: `feat(robot): it can swim`, `fix: ...`. One commit for one thing. A hook refuses the rest.
- Commit by yourself when a thing is done and `check` passes. Push, make a version or update Backlot only when asked.
- Never open a game window on somebody's screen without being asked: `look`, `film` and `check` need none.
