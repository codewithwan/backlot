# Rakit

An engine and a Studio for 3D games written in TypeScript. You write the world with three.js and the menus with React. Players get a real program: no browser inside, about 7 MB for a small game.

*Rakit* is Indonesian for putting something together, and for a raft.

## Begin

You need [Bun](https://bun.sh), git, the GitHub CLI signed in (`gh auth login`), and access to this repository.

On GitHub: open [rakit-template](https://github.com/codewithwan/rakit-template), press **Use this template**. Or here:

```bash
gh repo create my-game --private --clone --template codewithwan/rakit-template
```

```bash
cd my-game
```

```bash
bun install
```

```bash
bun run studio
```

You get a small robot that collects crystals on an island. Change it into your game.

## What is in it

| | |
|---|---|
| **Engine** | Rust: window, graphics (Metal, DirectX 12, Vulkan), sound, saves, menus. Your game is a script to it, so a change never builds any Rust |
| **Studio** | In the browser: every thing of the game alive, its movement as a film, numbers with sliders, sounds and files, git, checks and builds |
| **For Claude** | The same tools over MCP. A game brings its `.mcp.json`, so nothing has to be set up |
| **Versions** | A game stays on its version until you say `rakit update`. That checks the game afterwards, and can go back |

## The guide

| | |
|---|---|
| [Games](docs/GAMES.md) | `rakit.json`, the world, menus, sound, saves; what the engine can draw and what it can not |
| [Studio](docs/STUDIO.md) | The rooms, and how to show your own things |
| [MCP](docs/MCP.md) | Every tool Claude gets |
| [Lens](docs/LENS.md) | Films and measures of movement and sound |
| [Builds](docs/BUILDS.md) | The finished app for Mac, Windows and Linux |
| [Updates](docs/UPDATES.md) | Going to a new version, and back; how a new version of Rakit is made |
| [Engine](docs/ENGINE.md) | How it works inside |
| [Inside](docs/INSIDE.md) | The folders of this repository and their rules |

## State

Version 0.1.0. It comes out of a finished game that runs on it. Played by a person on macOS with an Apple chip only. Windows and Linux were built and walked through by a machine in that game, before Rakit was taken out of it; not since. No phones yet.
