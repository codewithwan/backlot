# New Game

A 3D game made with [Rakit](https://github.com/codewithwan/rakit). Right now it is a small robot that collects crystals on an island: change it into yours.

You need [Bun](https://bun.sh), git, and access to the Rakit repository.

```bash
bun install
bun run studio    # the Studio in the browser: every thing of the game, alive, with its numbers, git and builds
bun run dev       # the game in a window of the real engine, changes appear at once
```

| Where | What |
|---|---|
| `rakit.json` | Name, id, icon, which files belong to the game |
| `src/App.tsx` | What is on the screen: React |
| `src/world/` | The world: three.js, one file for each kind of thing |
| `src/values.json` | Numbers and colours, with sliders in the Studio |
| `studio/index.ts` | What the Studio shows, one line for each thing |
| `public/` | Pictures (PNG), sounds (MP3), models (GLB) |
| `test/` | Tests, and the walk that `bun run check` takes through the game |

```bash
bun run check          # types, and a walk through the game at four window sizes
bun run build          # the finished app for this computer, in .rakit/
bun run rakit update   # the newest Rakit, with a check afterwards
```

Claude Code finds the tools of Rakit by itself through `.mcp.json`: open this folder and ask for something.

Before players get it, change `id` in `rakit.json` to something of your own, once. The saves of players are kept under it.
