# Changes

## 0.5.0

Backlot is open source now, under the MIT licence, and nobody needs an invitation, Rust or the GitHub CLI to begin on a Mac with an Apple chip: the ready engine is fetched by itself. In `examples/tarkam-football` lies a whole game to look into.

The Studio has two new rooms:

- **Plan**: a board with every wish as a card, from the first idea to done. Claude writes a wish down before it makes anything, and what you call "not yet" goes back to the front. The tools are `plan_read`, `plan_add`, `plan_move`, `plan_note` and `plan_edit`.
- **Screens**: every page of the game as a picture, and which button leads where. They are written down in a file that `screens` in `backlot.json` names. `backlot screens_look` takes the pictures anew at four sizes and says which button is too small, lies on another one or runs out of the window, and which text nobody can read. In a walk, `fits('menu')` measures the same.
- It fits every window, from a phone to a wide screen.

The engine draws three more things, the same as in a browser:

- `soft(material)` lets light into skin, wax and leaves, and `rim(material)` puts a thin light along the outline.
- `<View tone={0.6} exposure={1}>`: bright colours glow out softly like on film (ACES).
- `grade` of a world says how it is filmed, so the Studio shows it as the game does. `mirror(mesh, { without })` leaves small things out of a reflection, which saves time.

And:

- `backlot new my-cup --from ../my-game` makes a new game out of another one, without its history, its plan and its keys.
- [Words of the trade](docs/TERMS.md): bump mapping, bloom, easing and the others in plain words, and which one mends "it looks like plastic".
- Three new skills for Claude: `terms`, `hud` and `sound`. A new game has them. For a game that is there already, copy them from `node_modules/backlot/template/.claude/skills/`, and `craft` and `finish` as well if you never changed them.
- `backlot check` works in a folder with a space in its name.

## 0.4.0

A game can take photos while it is played, and show them on its own pages.

- `screen.photo(name, note, picture, most, bare, part)`: the picture is read back and written beside the game, so nothing stands still for it. `most` = no wider than that, `bare` = without the menus, `part` = only the middle, as if the camera had stood closer.
- `<img src="photo:name">` shows one, `screen.kept(name)` gives its file, `screen.forget(name)` throws it away.

## 0.3.1

- A page can show PNG pictures: `<img src="/scene/river.png">`. Until now only SVG was drawn. Each is read once, however many places show it.
- The walk of `backlot check` and `backlot build` plays with exactly the files the finished app gets, so a picture that `leaveOut` takes away by mistake is found there. A picture that is missing is reported.

## 0.3.0

The Studio looks like a tool now: dark, square, neutral, with one amber for what is chosen.

- The rooms stand in a narrow rail on the left, the ones you seldom need under More. The list, the picture and the numbers have the rest of the window.
- On the right only the group you came for is open. How a thing is worn, moves, is lit and counted waits under its name.
- Your verdict in **Check** is always in sight, at the foot of the panel.
- A thing can have a small `picture` beside its name in the list.
- In a small window the list and the numbers lie over the picture and go away again.

The engine draws the same as a browser in three more places:

- Pictures and drawings with round corners are round.
- A line on one side of a box leaves no faint ghost on the other sides.
- A movement asked for by `transition` arrives, also when the look around it is worked out again before every picture.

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
