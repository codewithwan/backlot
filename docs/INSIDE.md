# Inside this repository

| Folder | What | May use |
|---|---|---|
| `kit/` | What a game imports | nothing |
| `native/` | The page, the painter and the start inside the engine | `kit` |
| `engine/` | The Rust program | |
| `build/` | Packs, walks, bundles, makes new games | `native`, `studio`, `deeds` |
| `deeds/` | Everything that can be done with a game, once | `build`, `studio` |
| `studio/` | The page and its server | `kit`, `lens`, `build`, `deeds`; the page itself only their types |
| `lens/` | Films and measures, for any project | nothing |
| `examples/` | `gallery` has one of everything the engine can draw, `tarkam-football` is a whole game | what a game may |
| `template/` | The new game, and the repository backlot-template | only what a game may |
| `moves/` | What a game needs to go to a version | |

`cli.ts` and `mcp.ts` are the two other doors to `deeds/`. Something new that can be done goes in there once, and all three have it.

`bun run pictures` takes the pictures of the guide anew, after a change to the Studio or to the template.

`bun run check` refuses: files over 300 lines, functions over 60 (components over 130), a folder that uses what it may not, files that need each other in a circle, wrong types, unformatted code, and versions that do not agree.
