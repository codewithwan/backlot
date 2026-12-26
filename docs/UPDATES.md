# Versions

## For a game

`package.json` names one version, and the game stays there:

```json
"backlot": "git+https://www.github.com/codewithwan/backlot.git#v0.2.0"
```

```bash
bun run backlot versions
```

```bash
bun run backlot update
```

It installs the newest one, changes in the game what that version needs, walks through the game and says what is new. The Studio does the same in the room **Build**. Commit before, so you see what it changed and can take it back.

To go to a certain version, or back: `bun run backlot update 0.2.0`.

The engine that belongs to a version is fetched once from its release on GitHub (with `gh`, because this repository is private), compared with the checksum in that version, and kept in `~/.backlot/engine/`. Is there none for this kind of computer, it is built once, which needs [Rust](https://rustup.rs).

### No commit matching

`error: no commit matching "v0.2.0" found for "backlot"` means that Bun looks into an older copy of Backlot it has kept. Backlot takes care of that by itself. If it still happens, install once without that copy:

```bash
BUN_INSTALL_CACHE_DIR=$(mktemp -d) bun install
```

### From Rakit

Until 0.1.2 Backlot was called Rakit. A game from then changes the name by hand, once: `rakit` becomes `backlot` in `package.json`, `.mcp.json`, `tsconfig.json` and every import, and `rakit.json` becomes `backlot.json`. Then `bun install`.

## Numbers

`0.2.0` to `0.2.1`: something was mended. `0.2.0` to `0.3.0`: something new, and a game may have to change; `moves/` does that where it can. From `1.0.0` on, only the first number may break a game.

## Making a new version of Backlot

1. Change it, with a test. `bun run check` and `bun run test` have to pass.
2. Commit it as [Working](WORKING.md#commits) says, and write under `## 0.3.0` in `CHANGELOG.md` what is new, for people who make games.
3. Does a game have to change something? Then a file in `moves/`.
4. Try it without letting anything out: `bun run release 0.3.0 --dry`
5. `bun run release 0.3.0`

The last one checks, tests, builds the engine for this kind of computer, commits, tags, pushes, puts the engine into a release and brings `backlot-template` up to date. Commit your own work before, so it stays apart.

## Working on Backlot and a game at the same time

Clone both beside each other, and make the game use the clone:

```bash
ln -sfn ../../backlot node_modules/backlot
```

`bun install` puts the released one back.
