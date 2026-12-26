# Changes

## 0.2.1

- A game with a Studio of its own can have the room Check too: `useCheck` in `backlot/studio/rooms/useCheck`.
- Things whose names have `:` or `+` in them can be put up with `review_show`.

## 0.2.0

Rakit is called Backlot now. A game from before changes the name by hand, once: see [Versions](docs/UPDATES.md#from-rakit).

The person looks and judges, Claude does the rest:

- The room **Check** in the Studio: Claude puts up what it made, you say "Good" or what is not right yet. In **Things** you leave a remark under anything. Claude reads both.
- `docs/WORKING.md` and `docs/CRAFT.md`, and two skills in every new game: how to make something great, and how to finish it.
- Commits say what kind of change they are (`feat`, `fix`, ...). It is checked everywhere, the room Git shows it, and `backlot release` works out the next version and its list of changes.

The engine draws much more, and a browser still shows the same picture:

- Shadows from suns and spots. `Sun` keeps them sharp around the player.
- Reflections: surroundings in smooth things, `sky()`, and `mirror()` for water and polished floors.
- Bones and recorded movement out of Blender, with `Moves` to glide between them.
- Pictures for bumps, roughness, metal, glow and dark corners. Up to eight in a shader of your own.
- Spots, sprites, lines, several materials on one mesh, soft glow and darker corners in `View`.
- What breaks while it waits (a promise nobody caught) is said out loud, and fails `backlot check`.


## 0.1.2

- A new version is found although Bun has kept an older copy of Backlot. Going on from 0.1.0 or 0.1.1 takes one more step, once: see [Versions](docs/UPDATES.md#no-commit-matching).

## 0.1.1

- `backlot mcp <folder>`: for a game that lies inside a larger repository.
- `lens` in backlot.json: a game with a page and a Studio of its own gets films and verdicts too.

## 0.1.0

The first version. The engine and the Studio come out of a finished game, and know nothing about it any more.

- An engine for macOS, Windows and Linux: draws scenes of three.js and menus of React without a browser inside. A small game is an app of about 7 MB.
- The Studio: every thing of a game alive, films of its movement, its sounds and files, git, checks and builds.
- Twenty-two things that can be done with a game, the same from the terminal, the Studio and Claude (MCP).
- A template that plays from the first minute.
- `backlot update` goes to a newer version, checks the game, and can go back.
