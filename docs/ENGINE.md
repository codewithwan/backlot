# The engine

A Rust program that opens a window, draws, plays sound, reads keys and fingers, and keeps saves. There is no browser and no web view in it. The game is a script to it, the way C# is to Unity, so a change to a game never builds any Rust.

```mermaid
flowchart LR
  G[A game<br/>three.js and React] --> P[build/pack.ts<br/>one script, styles as data]
  P --> E[engine/<br/>Rust: window, graphics,<br/>menus, sound, files]
  G --> S[The Studio<br/>in the browser]
```

## How a picture is made

`native/painter.ts` walks through the scene and writes a list of orders: first the shadows, each light on its part of one picture, then the mirrors, then the view itself. The engine follows that list and knows nothing about scenes. Materials of three.js become one small shader (`kit/shader.ts`) with only the parts a thing needs; in a browser `kit/alike.ts` draws with the very same one, so the Studio shows what players get.

three.js is still used for its maths and its lists of points. It draws in the Studio, never in the engine.

| Part | Where | What it does |
|---|---|---|
| Window and input | `engine/src/app.rs` | winit. Rests while nobody can see the window |
| The door | `engine/src/script.rs` | Runs the script in QuickJS. Everything it can reach is a function of `engine` |
| Graphics | `engine/src/gpu/`, `native/painter.ts` | wgpu: Metal, DirectX 12, Vulkan. Follows a list of numbers that the script writes for every picture |
| Menus | `engine/src/ui/`, `menus.rs` | Lays out boxes, draws them, their words and icons, finds what was touched |
| Sound | `engine/src/sound/` | A mixer with volumes in a tree; files are read on a thread of their own |
| Files | `engine/src/files.rs` | Saves, on a thread of their own. The one before is kept and used when the newest cannot be read. The script reaches nothing else on the disk |
| Others on the Wi-Fi | `engine/src/net.rs` | Nothing is opened before the script asks for it |
| Shapes made ahead | `engine/src/shapes.rs`, `build/shapes.ts` | Large shapes read from a file instead of worked out at every start |
| Splash | `engine/src/splash.rs` | On a thread of its own while the game gets ready |
| Pace | `engine/src/screen.rs` | Evens out the time between pictures |
| Trouble | `engine/src/tell.rs` | A log when something went wrong, and a report when the game cannot go on |
| The seal | `engine/src/seal.rs` | The script as byte code; a file that was changed is refused |
| The game's side | `native/` | A small page under React, three.js turned into orders, shaders translated |

## Rules

1. No game in Rust, and no name of one.
2. What the engine cannot read, it says, and `backlot check` fails on it.
3. The script is trusted, because it is the game. It must never load script from somebody else.
4. No new crate without a reason that is worth its size.
