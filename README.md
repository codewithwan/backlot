# Backlot

**Make a 3D game by saying what you want and looking at what comes out.** Claude does the rest: models, light, movement, numbers, checks, commits. You open the Studio, look, and press *Good* or write what is not right yet.

![A robot collects crystals on an island: the game every new project begins with, drawn by the engine](docs/pictures/game.jpg)

A backlot is the piece of ground behind a film studio where whole streets and islands are built. This one is an engine and a Studio in one repository. Games are written in TypeScript, the world with three.js and the menus with React, and players get a real program with no browser inside, about 7 MB for a small game.

## You look, Claude works

![The room Check in the Studio: a running robot, what to look at, and the buttons Good and Not yet](docs/pictures/check.jpg)

1. Say what you want: "the robot should swim".
2. Claude makes it, films it, looks at it itself, and puts it up in the room **Check**.
3. You look, alive and from every side. **Good**, or one sentence and **Not yet**. Claude reads it and goes on.

How the work is shared stands in [Working](docs/WORKING.md), and what makes something worth showing in [Craft](docs/CRAFT.md). Claude reads both in every game.

## The Studio

| | |
|---|---|
| ![A thing alive with its numbers](docs/pictures/things.jpg) | ![A movement as a film with its speed as a curve](docs/pictures/film.jpg) |
| **Things.** Everything in the game, alive, with sliders for its numbers and a line to tell Claude what should be different | **Film.** A movement picture by picture, its speed as a curve, and a verdict: does it jump, stop dead, shake? |
| ![Changes and commits](docs/pictures/git.jpg) | ![Metal, a mirror floor, a lizard with bones and scales, glowing lights](docs/pictures/gallery.jpg) |
| **Git.** What changed, and commits that say their kind: `feat`, `fix`, ... | **What it can draw.** Shadows, reflections, mirrors, metal, bones, bumps, glow: `examples/gallery` has one of each |

## A whole game to look into

![A child with a plastic ball on a village field, under the logo Tarkam Football](docs/pictures/tarkam.jpg)

**Tarkam Football** in [`examples/tarkam-football`](examples/tarkam-football) is village football from Indonesia, five against five: ten players with their cards, overhead kicks, rain and dusk, menus for every size of window. It was made by saying what was wanted. Its board with every wish, its things and its screens are all there to look at:

```bash
cd examples/tarkam-football && bun ../../cli.ts studio
```

Or begin your own game with it: `bun cli.ts new ../my-cup "My Cup" --from examples/tarkam-football`.

## Begin

You need [Bun](https://bun.sh) and git.

```bash
git clone https://github.com/codewithwan/backlot.git
```

```bash
cd backlot && bun install
```

```bash
bun cli.ts new ../my-game "My Game"
```

```bash
cd ../my-game && bun run studio
```

Then open the folder in Claude Code and say what you want. The tools are found by themselves through `.mcp.json`.

## What is in it

| | |
|---|---|
| **Engine** | Rust: window, graphics, sound, saves, menus. Your game is a script to it, so a change never builds any Rust |
| **Studio** | In the browser: look and judge, things, films, sounds, files, git, builds |
| **For Claude** | The same tools over MCP, two skills in every game, and commits that are checked |
| **Versions** | A game stays on its version until you say `backlot update`. That checks the game afterwards, and can go back |

## The guide

| | |
|---|---|
| [Working](docs/WORKING.md) | Who does what, commits, versions |
| [Craft](docs/CRAFT.md) | How to make something great: shape, light, colour, movement, camera, feel, sound |
| [Words of the trade](docs/TERMS.md) | Bump mapping, roughness, bloom, tone mapping and the others in plain words, and which one mends what |
| [Games](docs/GAMES.md) | `backlot.json`, the world, menus, sound, saves; what the engine can draw and what it can not |
| [Studio](docs/STUDIO.md) | The rooms, the plan, the screens, and how to show your own things |
| [Examples](docs/EXAMPLES.md) | A new game out of one that is there, and how a game becomes an example |
| [MCP](docs/MCP.md) | Every tool Claude gets |
| [Lens](docs/LENS.md) | Films and measures of movement and sound |
| [Builds](docs/BUILDS.md) | The finished app |
| [Updates](docs/UPDATES.md) | Going to a new version, and back; how a new version of Backlot is made |
| [Engine](docs/ENGINE.md), [Inside](docs/INSIDE.md) | How it works, and the folders of this repository |

## Licence

[MIT](LICENSE): use it, change it, sell what you make with it. The font in the engine, Instrument Sans, has the [SIL Open Font License](engine/fonts/OFL.txt).

## State

It comes out of a finished game that runs on it. What is new stands in the [changes](CHANGELOG.md).

- **Mac with an Apple chip:** a ready engine comes with every version, and people play on it.
- **Windows and Linux:** the same source, but no ready engine: it is built once on your computer, which needs [Rust](https://rustup.rs). Tried in the game it came from, not yet as Backlot.
- **Not yet:** phones, controllers, Apple's signature on finished apps. All of it in [Games](docs/GAMES.md#what-it-can-not).
