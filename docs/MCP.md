# Rakit for Claude

Every game brings a `.mcp.json`. Open its folder in Claude Code, allow the server **rakit** once, and ask for something: "make the robot jump higher and show me".

```json
{ "mcpServers": { "rakit": { "command": "bun", "args": ["node_modules/rakit/cli.ts", "mcp"] } } }
```

Does the game lie in a folder of a larger repository? Then its `.mcp.json` lies at the top and names that folder last: `["game/node_modules/rakit/cli.ts", "mcp", "game"]`.

For the Claude desktop app, which knows no folder, the paths have to be whole ones:

```json
{ "mcpServers": { "my-game": { "command": "bun", "args": ["/path/to/my-game/node_modules/rakit/cli.ts", "mcp", "/path/to/my-game"] } } }
```

The same words work in a terminal (`rakit look`, `rakit set_value robot.speed 8`) and in the Studio, because there is only one list of them, in `deeds/`.

| Tool | What | |
|---|---|---|
| `info` | What this game is: its name, versions, sizes, and what was built last. | looks |
| `look` | A picture of the running game from the real engine, without a window. | looks |
| `check` | Is the game right? Types, the checks of the game itself, and a walk through it in the real engine at four window sizes, without a window. | looks |
| `test` | Runs the tests of the game. | looks |
| `build` | Makes the finished app for this kind of computer: .dmg on a Mac, an installer and .zip on Windows, .deb and .tar.gz on Linux. | changes files here |
| `log` | What the window of `rakit dev` said last: mistakes stand here. | looks |
| `window` | Opens the game in a real window on the screen of whoever works here, where every change plays at once; with `close` it goes away again. | changes files here |
| `things` | Everything in the Studio that can be looked at: group, id, name and its moments. | looks |
| `film` | One picture with a thing at several moments in a row, the speed as a curve, and where its movement jumps, stops or shakes. | looks |
| `judge` | Only the verdict about movement, for everything or for some, the worst first. | looks |
| `sounds` | Length, loudness, clicks and silence of the sound files, as measured. | looks |
| `values` | Every number, colour and switch of the game that can be set, with its path and what it is now. | looks |
| `set_value` | Sets one value of the game. | changes files here |
| `git_state` | Which branch, how far ahead or behind, and which files changed. | looks |
| `git_diff` | What changed line by line: in one file, in everything, or in one commit. | looks |
| `git_log` | The last commits of this branch, newest first. | looks |
| `git_commit` | Keeps the changed files, all or only those named, with a sentence that says what changed. | changes files here |
| `git_branch` | Lists the branches, or goes to one. | changes files here |
| `git_aside` | Puts changed files aside, or takes the last ones that were put aside back. | changes files here |
| `git_push` | Sends the commits of this branch to the remote, for example GitHub. | sends to others |
| `git_pull` | Takes over what others have pushed to this branch. | changes files here |
| `versions` | The version of Rakit this game uses, and whether there is a newer one. | looks |
| `update` | Takes this game to the newest Rakit, or to the version named, also an older one. | changes files here |

It can not run a command of its own through this server, and nothing here deletes files. `git_push` is the only tool that sends anything to others, and Claude is told to ask first.
