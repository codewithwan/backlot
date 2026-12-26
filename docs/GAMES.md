# Making a game

## rakit.json

It lies in the folder of the game. Only `name` and `id` are needed.

| Word | What |
|---|---|
| `name` | As players read it |
| `id` | Such as `org.example.mygame`. The saves of players lie in a folder of this name: never change it once somebody has played |
| `version` | Without it: that of `package.json` |
| `about`, `author`, `genre` | For installers. `genre` is a kind of the freedesktop.org list, such as `ActionGame` |
| `app` | The file whose default export React shows. Without it `src/App.tsx` |
| `styles` | Style sheets, later ones win |
| `assets` | Folder with pictures, sounds and models. Without it `public` |
| `leaveOut` | Regular expressions: files in there that players do not get |
| `back` | The colour before the first picture |
| `icon` | A PNG of 1024 by 1024. All other sizes are made from it |
| `studio` | What the Studio shows, see [Studio](STUDIO.md) |
| `values` | JSON files whose numbers, colours and switches can be set in the Studio |
| `walk` | How `rakit check` plays through the game, see below |
| `test`, `check` | Commands of your own for `rakit test`, and besides the walk for `rakit check` |
| `out` | Where everything built goes. Without it `.rakit` |
| `most` | The finished game may never be larger, in MB: then the build fails |
| `network` | One sentence: why the game talks to others on the Wi-Fi. Without it a Mac refuses |
| `entry` | Instead of `app`: a start of your own that calls `play`, see `native/play.tsx` |
| `ahead` | A file that makes things once, when the game is packed. Its default export gets (game folder, where to) |
| `lens` | For a game with a page of its own: how Lens starts and finds it, the same words as in a `lens.json` ([Lens](LENS.md)) |
| `icons`, `covers`, `forms`, `mark` | Your own icons, pictures of installers, forms of installers, second drawing of the splash |

## The world

A `World` is an object with a scene, and a `step` that moves it on and sets the camera. `<View world={...} />` shows it, as large as its box.

```tsx
import * as THREE from 'three'
import { View, type World } from 'rakit'

class Room implements World {
  scene = new THREE.Scene()
  box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: '#ff7a45' }))
  constructor() {
    this.scene.background = new THREE.Color('#8fd0ea')
    this.scene.add(this.box, new THREE.HemisphereLight('#fff', '#667', 2))
  }
  step(secs: number, camera: THREE.PerspectiveCamera) {
    this.box.rotation.y += secs
    camera.position.set(0, 1.5, 4)
    camera.lookAt(0, 0, 0)
  }
}
const room = new Room()
export default () => <View world={room} />
```

Everything from `rakit` does the same in the Studio, in a browser and in the finished game:

| | |
|---|---|
| `View`, `World` | The world in the menus |
| `Keys` | What is held down and what was just pressed |
| `model(path)` | A GLB from the folder with the assets: shapes and colours |
| `picture(path)` | A PNG as a texture |
| `outline(mesh, ...)` | An ink line around a thing |
| `sound` | `sound.play`, `sound.loop`, volumes |
| `save`, `load` | Saves of the player |
| `carry`, `carried` | Where the player is, across a change while `rakit dev` runs |
| `engine`, `screenOf` | The window: full screen, limit of pictures, measurements. Null in a browser |
| `ours` | True while you work on the game: for tools that players do not get |

## What the engine can draw

- `Mesh`, `InstancedMesh` and `Points` with `BufferGeometry`.
- `MeshBasicMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial` and `MeshToonMaterial` with colour, `map`, `emissive`, roughness, metal, `flatShading`, `vertexColors`, transparency; and `ShaderMaterial` of your own.
- Up to three suns (`DirectionalLight`) and six lamps (`PointLight`), light of the sky (`HemisphereLight`), `AmbientLight`. Fog.
- PNG pictures, also with hard pixels (`magFilter = THREE.NearestFilter`).

## What it can not

Better known before than found out later:

- No shadows, no reflections, no `SpotLight`. A dark round patch under a figure does a lot.
- No bones and no recorded animation: movement is code, as in `src/world/robot.ts` of the template.
- One picture per material. No normal maps, no roughness maps.
- One material per mesh. No `Line`, no `Sprite`.
- Pictures are PNG, models GLB, sounds MP3. Nothing else is read.
- No `<mesh>` in JSX: the world is made of objects, menus are JSX.
- Styles: boxes, flex, colours, corners, borders, shadows, simple movement. A style the engine does not know is printed by `rakit look` and fails `rakit check`.
- Keyboard, mouse and touch. No controllers, no phones yet.

If something looks right in the Studio and not in the game, compare them: room **Play**, button **From the engine**.

## The walk

`rakit check` opens the game without a window at 1280x800, 1024x600, 844x390 and 2560x1080 and fails when anything complains. With a script of your own it also plays:

```json
"walk": { "script": "test/walk.js", "frames": 420, "seen": "test/seen.json" }
```

The script sets `globalThis.test = (n) => { ... }`, called before every picture (60 a second), and must print `walk done` with `engine.log('walk done')`. `press('Play')` presses a button by its words, `key('KeyW', true)` holds a key. What it prints with `wrong:` in front is a mistake. With `seen`, the last picture is compared with the one from before; `rakit check --keep` takes the new one as right.

`saves` puts files into the save folder first: `{ "my.save": "test/save.json" }`.
