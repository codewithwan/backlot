# Making a game

## backlot.json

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
| `screens` | The list of screens and the ways between them, see [Studio](STUDIO.md) |
| `values` | JSON files whose numbers, colours and switches can be set in the Studio |
| `walk` | How `backlot check` plays through the game, see below |
| `test`, `check` | Commands of your own for `backlot test`, and besides the walk for `backlot check` |
| `out` | Where everything built goes. Without it `.backlot` |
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
import { View, type World } from 'backlot'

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

Everything from `backlot` does the same in the Studio, in a browser and in the finished game:

| | |
|---|---|
| `View`, `World` | The world in the menus |
| `Keys` | What is held down and what was just pressed |
| `model(path)`, `Moves` | A GLB from the folder with the assets, and its recorded movements |
| `Sun`, `shadows`, `sky`, `mirror` | Light, shadows and reflections, see below and [Craft](CRAFT.md) |
| `soft`, `rim` | Light that goes into skin, and light on the edge of a shape. What these words mean: [Words of the trade](TERMS.md) |
| `picture(path)` | A PNG as a texture |
| `outline(mesh, ...)` | An ink line around a thing |
| `sound` | `sound.play`, `sound.loop`, volumes |
| `save`, `load` | Saves of the player |
| `carry`, `carried` | Where the player is, across a change while `backlot dev` runs |
| `engine`, `screenOf` | The window: full screen, limit of pictures, measurements. Null in a browser |
| `ours` | True while you work on the game: for tools that players do not get |

## What the engine can draw

![The gallery: metal, a mirror floor, bones, bumps, sprites, lines, shadows, glow](pictures/gallery.jpg)

The folder `examples/gallery` has one of everything. The same picture comes out of the Studio, a browser and the finished game.

| | |
|---|---|
| Objects | `Mesh`, `InstancedMesh`, `SkinnedMesh`, `Points`, `Sprite`, `Line`, `LineSegments`, `LineLoop`, with `BufferGeometry`; several materials on one mesh through groups |
| Materials | `MeshBasicMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial`, `MeshToonMaterial`, `ShadowMaterial`, `SpriteMaterial`, `PointsMaterial`, `LineBasicMaterial`, and `ShaderMaterial` of your own with up to eight pictures |
| Pictures on them | Colour, bumps (`normalMap`), roughness and metal, glow, dark corners (`aoMap`), and see-through |
| Light | Three suns (`DirectionalLight`), six lamps (`PointLight`, `SpotLight`), `HemisphereLight`, `AmbientLight`, fog |
| Shadows | `castShadow` and `receiveShadow` as in three.js, from suns and spots, three at a time. `new Sun({ from, around })` keeps them sharp around the player, `shadows(object)` turns them on for all its parts |
| Reflections | `scene.environment` or `envMap` with a picture of the whole surroundings; `sky()` makes one. `mirror(mesh)` turns something flat into water or a polished floor, two in sight at a time. `without` says what it may leave out: everything else is drawn a second time |
| Surfaces | `soft(material)`: light goes a little way in, as into skin. `rim(material)`: a thin light along the outline |
| Models | GLB: shapes, colours, PNG pictures, bones, recorded movement. `new Moves(model).play('run')` glides from one movement to the next |
| Film | `<View glow={0.3} corners={0.25} tone={0.6} exposure={1}>`: bright things shine, corners are a little darker, and bright colours glow out softly like on film (ACES). As `grade` of the world (`grade = { glow: 0.3, tone: 0.6 }`) the Studio shows it as well |

## Photos

`screen.photo(name, note, picture, most, bare, part)` asks for a photo of the next picture. It is read back while the game goes on and stands beside the game as `photos/name.png`. `<img src="photo:name">` shows it on a page, `screen.kept(name)` gives the file and `screen.forget(name)` throws it away. A browser has none of this: ask for `screenOf?.photo` first, and have something else to show.

## What it can not

Better known before than found out later:

- Shadows from a `PointLight`. A `SpotLight` that looks down does nearly the same.
- Glass that bends what is behind it, fog with volume, shadows of light through smoke. Reflections show the surroundings or lie in a flat mirror; a ball does not show the player beside it.
- Shapes that melt into each other (morph targets). Bones do most of what a face needs.
- Lines are one point thick. Without `tone` a colour is exactly what you set; `renderer.toneMapping` is not read.
- Light that goes into something (`soft`) is the cheap kind: it does not know how thick the thing is.
- `map`, bumps and the other pictures of one material share one place and one repeat, that of the first.
- Pictures are PNG, models GLB with PNG inside, sounds MP3. Nothing else is read.
- No `<mesh>` in JSX: the world is made of objects, menus are JSX.
- Styles: boxes, flex, colours, corners, borders, shadows, simple movement. A style the engine does not know is printed by `backlot look` and fails `backlot check`.
- Keyboard, mouse and touch. No controllers, no phones yet.

If something looks right in the Studio and not in the game, compare them: room **Play**, button **From the engine**.

## The walk

`backlot check` opens the game without a window at 1280x800, 1024x600, 844x390 and 2560x1080 and fails when anything complains. With a script of your own it also plays:

```json
"walk": { "script": "test/walk.js", "frames": 420, "seen": "test/seen.json" }
```

The script sets `globalThis.test = (n) => { ... }`, called before every picture (60 a second), and must print `walk done` with `engine.log('walk done')`. `press('Play')` presses a button by its words, `key('KeyW', true)` holds a key. `fits('shop')` stops the walk when a button lies outside the window, is too small or covers another one, or when text cannot be read. What it prints with `wrong:` in front is a mistake. With `seen`, the last picture is compared with the one from before; `backlot check --keep` takes the new one as right.

`saves` puts files into the save folder first: `{ "my.save": "test/save.json" }`.
