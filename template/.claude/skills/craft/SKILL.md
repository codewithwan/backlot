---
name: craft
description: How to make things in this game look and feel great - models, light, colour, movement, camera, feel, sound, menus. Use before making or changing anything that can be seen, heard or felt.
---

Read the part you need in `node_modules/backlot/docs/CRAFT.md`, always with "First, three questions" and "Before you put it up". What the engine can draw stands in `node_modules/backlot/docs/GAMES.md`.

Icons, logos, menus and the HUD have a skill of their own, `hud`; sounds too, `sound`. Words nobody knows, or complaints in everyday words: `terms`.

Then:

1. Say the style of this game to yourself in three lines. They stand in `CLAUDE.md` under "Style"; if nothing stands there yet, propose them to the person first.
2. Make it in `src/world/`, with its numbers in `src/values.json` and a line in `studio/index.ts` with every moment it has.
3. `film` it from several sides, and `look` at it in the running game. Mend what you see, and look again. The first try is never the one to show.
4. Finish as the skill `finish` says.
