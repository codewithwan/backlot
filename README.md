<div align="center">

<img src="docs/icons/logo.png" width="560" alt="Backlot">

### Make a 3D game by saying what you want and looking at what comes out

Claude does the rest: models, light, movement, numbers, checks, commits.<br>
You open the Studio, look, and press **Good** or write what is not right yet.

[![Version](https://img.shields.io/github/v/release/codewithwan/backlot?style=flat-square&label=version&color=ffcf4a&labelColor=1b1424)](https://github.com/codewithwan/backlot/releases/latest)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-4fd07f?style=flat-square&labelColor=1b1424)](LICENSE)
[![Ready engine for Macs with an Apple chip](https://img.shields.io/badge/ready_engine-Mac,_Apple_chip-4fbdf5?style=flat-square&labelColor=1b1424)](#state)

**[Begin](#begin)** · **[How it works](#how-it-works)** · **[The Studio](#the-studio)** · **[Tarkam Football](#tarkam-football)** · **[The guide](#the-guide)**

<img src="docs/pictures/tarkam-goal.webp" width="800" alt="A match of Tarkam Football: Ujang dribbles past three opponents, scores, and his team runs to him">

<sub><b>Tarkam Football</b>, made with Backlot and drawn by its engine.<br>The whole game lies in <a href="examples/tarkam-football">examples/tarkam-football</a>.</sub>

</div>

A backlot is the piece of ground behind a film studio where whole streets and islands are built. This one is an engine and a Studio in one repository. Games are written in TypeScript, the world with three.js and the menus with React. Players get a real program with no browser inside, about 7 MB for a small game.

## How it works

<table>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/icons/say.png" width="72" alt=""><br><b>1. Say it</b><br>"Where are the overhead kicks?"</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/make.png" width="72" alt=""><br><b>2. Claude makes it</b><br>It films the kick, looks at the film, and mends what is wrong</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/look.png" width="72" alt=""><br><b>3. You look</b><br>Alive in the Studio, from every side and in slow motion</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/check.png" width="72" alt=""><br><b>4. Good, or not yet</b><br>One sentence is enough, and Claude goes on from there</td>
</tr>
</table>

![The room Check in the Studio: Tarkam Football runs in the middle, beside it what to look at and the buttons Good and Not yet](docs/pictures/tarkam-check.webp)

How the work is shared stands in [Working](docs/WORKING.md), and what makes something worth showing in [Craft](docs/CRAFT.md). Claude reads both in every game.

## The Studio

It runs in your browser. These are the rooms, with Tarkam Football in them.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/tarkam-things.webp" alt="Ujang dribbles a leather ball, with a list of all his movements"><br><img src="docs/icons/things.png" width="36" alt="" align="middle"> <b>Things</b><br>Everything in the game, alive, with sliders for its numbers and a line to tell Claude what should be different.</td>
<td width="50%" valign="top"><img src="docs/pictures/tarkam-film.webp" alt="An overhead kick as a strip of pictures with its speed as a curve"><br><img src="docs/icons/film.png" width="36" alt="" align="middle"> <b>Film</b><br>A movement picture by picture, its speed as a curve, and a verdict: does it jump, stop dead, tremble?</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/tarkam-plan.webp" alt="A board with five columns of cards"><br><img src="docs/icons/plan.png" width="36" alt="" align="middle"> <b>Plan</b><br>Every wish is a card, from the first idea to done. Claude writes it down before it makes anything.</td>
<td width="50%" valign="top"><img src="docs/pictures/tarkam-screens.webp" alt="All pages of the game with arrows between them"><br><img src="docs/icons/screens.png" width="36" alt="" align="middle"> <b>Screens</b><br>Every page as a picture and which button leads where, checked from a phone to a wide window.</td>
</tr>
</table>

<table>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/icons/play.png" width="48" alt=""><br><b>Play</b><br>The game itself, beside your work</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/sounds.png" width="48" alt=""><br><b>Sounds</b><br>Listen to each one and see its loudness</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/git.png" width="48" alt=""><br><b>Git</b><br>What changed, and commits that say their kind</td>
<td align="center" valign="top" width="25%"><img src="docs/icons/build.png" width="48" alt=""><br><b>Build</b><br>The finished app, ready to hand out</td>
</tr>
</table>

## Tarkam Football

<div align="center"><img src="examples/tarkam-football/public/assets/icons/logo.png" width="380" alt="Tarkam Football"></div>

Village football from Indonesia, five against five. "Tarkam" is short for *antar kampung*, "between villages": the small tournaments people play there on any field they can find.

It was made with Backlot by saying what was wanted. Its models, pictures and icons come out of code in the game itself, without Blender and without anything downloaded.

<table>
<tr>
<td width="50%"><img src="docs/pictures/tarkam-players.webp" alt="Pick a player: ten children of two villages, and the card of Ujang with his stats"></td>
<td width="50%"><img src="docs/pictures/tarkam-setup.webp" alt="Set up the match: ball, clothes and weather"></td>
</tr>
</table>

<table>
<tr>
<td align="center" width="33%"><img src="docs/pictures/tarkam-afternoon.webp" alt="A corner in the afternoon sun"><br><img src="examples/tarkam-football/public/assets/icons/afternoon.png" width="32" alt=""><br><b>Afternoon</b></td>
<td align="center" width="33%"><img src="docs/pictures/tarkam-rain.webp" alt="A match in the rain, with puddles that mirror the players"><br><img src="examples/tarkam-football/public/assets/icons/rain.png" width="32" alt=""><br><b>Rain</b></td>
<td align="center" width="33%"><img src="docs/pictures/tarkam-dusk.webp" alt="A match at dusk in red light"><br><img src="examples/tarkam-football/public/assets/icons/dusk.png" width="32" alt=""><br><b>Dusk</b></td>
</tr>
</table>

<table>
<tr><td width="66" align="center"><img src="examples/tarkam-football/public/assets/icons/change.png" width="36" alt=""></td><td><b>Ten children</b> from two villages, each with a card, two outfits, stats and a special move</td></tr>
<tr><td width="66" align="center"><img src="examples/tarkam-football/public/assets/icons/trick.png" width="36" alt=""></td><td><b>Skills and overhead kicks:</b> step over, quick feet, spinning top, sombrero, headers, sliding tackles</td></tr>
<tr><td width="66" align="center"><img src="examples/tarkam-football/public/assets/icons/out.png" width="36" alt=""></td><td><b>The rules:</b> throw-ins, corners, goal kicks and offside</td></tr>
<tr><td width="66" align="center"><img src="examples/tarkam-football/public/assets/icons/puddles.png" width="36" alt=""></td><td><b>Weather that matters:</b> puddles slow the ball down, and mirror whoever runs through</td></tr>
<tr><td width="66" align="center"><img src="examples/tarkam-football/public/assets/icons/auto.png" width="36" alt=""></td><td><b>Auto:</b> everybody plays by themselves, and you only watch</td></tr>
</table>

After the first step of [Begin](#begin), look at it in the Studio, with every wish on its board:

```bash
cd examples/tarkam-football && bun ../../cli.ts studio
```

There `bun ../../cli.ts dev` opens the game in a window. It is silent here, because its sounds may not be handed out as files. [Its own page](examples/tarkam-football/README.md) has the keys to play with and says how to make the sounds.

## Begin

You need [Bun](https://bun.sh), git and [Claude Code](https://claude.com/claude-code).

**1.** Get Backlot:

```bash
git clone https://github.com/codewithwan/backlot.git && cd backlot && bun install
```

**2.** Make a game, either a new one:

```bash
bun cli.ts new ../my-game "My Game"
```

or one that begins as Tarkam Football:

```bash
bun cli.ts new ../my-game "My Game" --from examples/tarkam-football
```

**3.** Open its Studio:

```bash
cd ../my-game && bun run studio
```

**4.** Open the folder in Claude Code and say what you want. The tools are found by themselves through `.mcp.json`.

## What is in it

<table>
<tr><td width="66" align="center"><img src="docs/icons/engine.png" width="40" alt=""></td><td><b>Engine</b></td><td>Rust: window, graphics, sound, saves, menus. Your game is a script to it, so a change never builds any Rust</td></tr>
<tr><td width="66" align="center"><img src="docs/icons/look.png" width="40" alt=""></td><td><b>Studio</b></td><td>In the browser: look and judge, plan, screens, things, films, sounds, files, git, builds</td></tr>
<tr><td width="66" align="center"><img src="docs/icons/tools.png" width="40" alt=""></td><td><b>For Claude</b></td><td>The same tools over MCP, five skills in every game, and commits that are checked</td></tr>
<tr><td width="66" align="center"><img src="docs/icons/light.png" width="40" alt=""></td><td><b>What it can draw</b></td><td>Shadows, reflections, mirrors, metal, skin, bones, bumps, glow: <a href="examples/gallery"><code>examples/gallery</code></a> has one of each</td></tr>
<tr><td width="66" align="center"><img src="docs/icons/versions.png" width="40" alt=""></td><td><b>Versions</b></td><td>A game stays on its version until you say <code>bun run backlot update</code>. That checks the game afterwards, and can go back</td></tr>
</table>

## The guide

<img src="docs/icons/guide.png" width="64" alt="">

Claude reads these pages, and so can you.

| Page | What stands there |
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

## State

| Where | How far it is |
|---|---|
| **Mac with an Apple chip** | A ready engine comes with every version, and people play on it |
| **Windows and Linux** | The same source, but no ready engine: it is built once on your computer, which needs [Rust](https://rustup.rs). Tried in the game Backlot came from, not yet as Backlot |
| **Not yet** | Phones, controllers, Apple's signature on finished apps. All of it in [Games](docs/GAMES.md#what-it-can-not) |

What is new stands in the [changes](CHANGELOG.md).

## Licence

[MIT](LICENSE): use it, change it, sell what you make with it. The font in the engine, Instrument Sans, has the [SIL Open Font License](engine/fonts/OFL.txt).

The icons and the logo on this page are made of clay by code as well: `bun docs/icons/make.ts`.
