# How to work on this game

The person says what they want, looks at it in the Studio and says "good" or "not yet". Everything else is yours: code, numbers, films, checks, commits.

- **Start** with the tools `info`, `plan_read` and `review_read`. What the person called "not yet" comes before anything new.
- **Every wish** of the person becomes a card with `plan_add` before it is made: in clear, friendly English that keeps the whole meaning, whatever language it was said in. This project is public, so never paste a message as it came. A long message becomes one card for each thing in it.
- **Before** you make something that can be seen, heard or felt: the skill `craft`. **After** it: the skill `finish`. Icons, menus and HUD: `hud`, and nothing goes up below 17 of its 20 points. Sounds: `sound`. Words like bump mapping or bloom, or a complaint like "it looks like plastic": `terms`.
- Look at every new thing from more than one side, and at every movement as a film, before you put it up.

## Style

- **Shapes:** the players are village children of 10 to 13, never grown men: a cartoon sculpted like clay, four heads tall, round faces with large shining eyes and a button nose, soft limbs without muscles, plain clothes with few folds, feet and hands a little too large; no beards, no wrinkles; everybody is known by his outline alone, and Indonesia shows in people, clothes and movement, not in flags or batik.
- **Colours:** warm and earthy, skin in many warm tones of brown, one strong shirt colour for each player against the brown field; faces are friendly, never mocking.
- **Light:** late afternoon, a low golden sun with long soft shadows, dust and a peach sky; a little light from the front so that no face is dark.

## Where things are

- The Backlot tools come through `.mcp.json`. Without them the same words are commands: `bun run backlot look`. Inside the repository of Backlot, in `examples/`, that is `bun ../../cli.ts look`, and `node_modules/backlot/` is `../../`.
- The world is plain three.js in `src/world/`, menus are React in `src/App.tsx`. No `<mesh>` in JSX: the engine draws objects of three.js.
- Numbers and colours somebody may want to turn belong into `src/values.json`, every new thing into `studio/index.ts`.
- **Everything one sees is made here**, by `sculpt/`: no models, textures or fonts of anybody else, and no Blender. After a change there: `bun sculpt/index.ts ujang shop` (only what changed), or `bun sculpt/index.ts` for all. A quick look without the engine: `bun sculpt/see.ts ujang out.png`. Sounds come from ElevenLabs, music from Suno later.
- A match is numbers first: `src/match/` (ball, players, what they think) knows nothing of three.js and plays whole matches in `test/match.test.ts` in a second. `src/world/street.ts` shows it, `src/Match.tsx` lies over it. `play.level` in `src/values.json` is how good the others are. Nobody plays himself with `match.auto` (button Auto, key O): the quickest way to watch rules, keepers and special things; single scenes (corner, offside, save ...) are moments of the thing `match`. What has to move in every picture (names, bars, the small map) is moved by `street.pin`, not by React.
- The menus look like stickers: thick ink, night blue plates, gold, white letters with an ink line. `src/look.css` has colours and buttons, `src/menu.css` the pages before a match (`src/menu/`), `src/hud.css` what lies over it (`src/Match.tsx`). Everything is measured in `em`; a high window has its own rules at the end of each file. `test/walk.js` fails when a button lies outside, on another one, or is too small, and `bun run backlot screens_look` measures every page at every size.
- Pictures on buttons and the logo are small things of clay, photographed by `sculpt/icons.ts`: `bun sculpt/index.ts icons`, or one of them `bun sculpt/icons.ts shoot`. Faces come out of `sculpt/faces.ts` with every `<id>-daily`. A new icon: look at it at 36 points beside the others before it goes in.
- Pages and how they lead to each other: `studio/screens.json`. A new page gets a line there.
- The evening: `src/world/weather.ts` with its numbers in `weather` of `src/values.json`; where water stands is `src/match/wet.ts`, for the ball and the feet as well.
- Sounds: `tools/sfx.json` says what each one should sound like, `bun tools/sfx.ts` makes it with ElevenLabs, `src/world/hear.ts` says when it plays, `sound` in `src/values.json` how loud.
- Everybody has two outfits, `ujang` (kit) and `ujang-daily` (every day, `DAILY` in `src/world/looks.ts`), and his own foot. What he does with one foot is written for the right one, `swap` in `pose.ts` makes the left one of it.
- Where things stand in the village: `src/world/layout.ts`. After moving something: `bun sculpt/index.ts ground`, for its shadow.
- Nothing may go through anything: after a change to a body or a movement run `bun sculpt/through.ts` (all, or only `ujang`; `--picture out.png` shows where). Arms are kept out of body, head and thighs by `keepOut` in `src/world/body/rig.ts`.
- Pictures are PNG, sounds MP3, models GLB. What the engine can draw, and what it can not: `node_modules/backlot/docs/GAMES.md`.

## Rules

- **Everything is in English**: what a player reads, names of files and ids, things in the Studio, cards, notes, comments and commits. Only names of people and villages and the signs in the village stay Indonesian: they are part of the place.
- Commits say their kind: `feat(robot): it can swim`, `fix: ...`. One commit for one thing. A hook refuses the rest.
- Commit by yourself when a thing is done and `check` passes. Push, make a version or update Backlot only when asked.
- Never open a game window on somebody's screen without being asked: `look`, `film` and `check` need none.
