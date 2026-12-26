# The Studio

```bash
bun run studio
```

It runs in the browser and only on this computer (`http://127.0.0.1:5200/studio`; the game itself is at `/`).

![Things: the robot jumps, with its moments and numbers](pictures/things.jpg)

The rooms are in the rail on the far left, those you seldom need under **More**. Then the list, the picture, and on the right the panel, where one group is open and the others wait under their names. The two buttons in the bar fold the list and the panel away.

| Room | What it is for |
|---|---|
| **Check** | What Claude put up for you: look, then **Good**, or what is not right and **Not yet**. It is kept in `review.json` |
| **Things** | Everything you told it about, alive: turn it, stop it, one step at a time, choose a moment. On the right the numbers of `values`, with sliders; a change is written into the file and shows at once. Under it a remark for Claude |
| **Play** | The game in any window size. **From the engine** takes the same moment from the real engine |
| **Sounds** | Every sound file: listen, length, loudness, clicks |
| **Files** | Pictures, sounds and models, with their sizes |
| **Git** | What changed, line by line; commit all or some; branches; put aside and take back; push and pull |
| **Build** | Check, test, the finished app; the game in a window of the real engine; the pictures of the last walk; whether there is a newer Backlot |

**Film** above a thing shows its movement picture by picture and marks where it jumps, stops dead or shakes: see [Lens](LENS.md).

The address holds the place, so it can be sent to somebody who has the Studio open too: `/studio#things/robot/run`.

## Showing your own things

`studio/index.ts` lists them, and one line is enough:

```ts
{ id: 'tree', name: 'Tree', group: 'Things', make: () => ({ object: tree() }) }
```

| Word | What |
|---|---|
| `id`, `name`, `group` | How it is called and where it stands in the list |
| `make(moment)` | Gives `{ object, step?, signals?, dispose? }`. `step(secs)` moves it on |
| `moments` | States to open by themselves: `[['run', 'Runs'], ['jump', 'Jumps']]` |
| `picture` | A small picture beside its name in the list |
| `secs` | How long it takes before it repeats |

`worldThing('island', 'Island', () => new Game())` shows a whole world. Chance is the same every time a thing is opened, so two films can be compared.

## Values

A JSON file named in `values` (backlot.json) and in `studio({ values })`. Numbers get a slider, colours a field of colours, true and false a switch. Only a value of the same kind can be put in its place.

## A Studio of your own

A game with its own page uses the door alone: `backlot({ pages: false })` from `backlot/vite` in its `vite.config.ts`, and starts Vite with `bun node_modules/vite/bin/vite.js`: Node cannot read it. The rooms Git and Build are hooks (`backlot/studio/rooms/useGit`, `useBuild`) that give back everything a room shows, and the parts are in `backlot/studio/parts`.

## Safe by itself

The server answers only this computer, only under its own name, and only a page that carries the word it was given at the start. It does what stands in `deeds/` and nothing else, and there is no way to run a command of one's own through it.
