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
| **Plan** | Every wish as a card, from the first thought to "good": [the plan](#the-plan). It is kept in `plan.json` |
| **Screens** | Every screen of the game and how one gets there: [the screens](#the-screens) |
| **Things** | Everything you told it about, alive: turn it, stop it, one step at a time, choose a moment. On the right the numbers of `values`, with sliders; a change is written into the file and shows at once. Under it a remark for Claude |
| **Play** | The game in any window size. **From the engine** takes the same moment from the real engine |
| **Sounds** | Every sound file: listen, length, loudness, clicks |
| **Files** | Pictures, sounds and models, with their sizes |
| **Git** | What changed, line by line; commit all or some; branches; put aside and take back; push and pull |
| **Build** | Check, test, the finished app; the game in a window of the real engine; the pictures of the last walk; whether there is a newer Backlot |

**Film** above a thing shows its movement picture by picture and marks where it jumps, stops dead or shakes: see [Lens](LENS.md).

The address holds the place, so it can be sent to somebody who has the Studio open too: `/studio#things/robot/run`.

It fits every window. Below 900 pixels the rail lies at the bottom and the panel under the picture, on a low window (a phone on its side) beside it; the list comes over the picture when it is called. Whatever is too long for a bar can be pushed sideways.

## The plan

![Plan: five columns with cards](pictures/plan.jpg)

Every wish is a card before it is made, with your own words on it, letter by letter. It goes from left to right:

| Column | What stands there |
|---|---|
| **Ideas** | For later |
| **Next** | What is made next, the first card first |
| **Doing** | What is being made. "Not yet" brings a card back here, in front, with your reason as a note |
| **To check** | It was put up and waits for you in the room Check |
| **Done** | You said "good" |

Drag a card, with a finger after holding it for a moment, or choose the place in its menu `…`. By keys: arrows go from card to card, with Shift they take it along, Enter opens it, `N` writes a new one, `/` finds. On the card stand what it is about, when it is done, the notes with who wrote them, and its commits. **Put it aside** is for what you do not want any more: it can be taken back, nothing is deleted.

It is kept in `plan.json` of the game, a list to be read and committed like the rest:

```json
{
  "id": "the-robot-runs-softer",
  "title": "The robot runs softer",
  "kind": "fix",
  "column": "check",
  "words": "it runs so stiff, the arms do not move",
  "at": "2026-12-27T12:04:09.120Z",
  "about": ["robot/run", "screen:play"],
  "points": [{ "what": "The arms swing wider", "ok": true }],
  "notes": [
    { "at": "2026-12-27T12:20:41.007Z", "by": "claude", "text": "The arms have a speed of their own now." }
  ],
  "commits": ["a1b2c3d"],
  "review": "the-robot-runs"
}
```

`by` is `person` or `claude`, `about` holds things as `robot/run` and screens as `screen:play`, `review` is the card in the room Check. What is empty is left out, and the order in the file is the order in the column. Two can write at once: a change to a card that somebody else changed meanwhile is refused, and says so.

## The screens

![Screens: pictures of the screens with arrows between them](pictures/screens.jpg)

Every screen of the game and every way between them, with pictures from the real engine. Choose one to see it in four window sizes side by side, to take its pictures anew, or to go there **live** and play on. What you write beside it becomes a card in the plan that names the screen.

The game names them in a JSON file, which `backlot.json` names: `"screens": "studio/screens.json"`.

```json
[
  { "id": "begin", "name": "Begin", "to": [{ "screen": "play", "by": "Play" }] },
  {
    "id": "play",
    "name": "Playing",
    "about": "The island, and how many crystals are taken",
    "after": "begin",
    "steps": [{ "press": "Play" }, { "key": "KeyW", "for": 40 }],
    "to": [{ "screen": "done", "by": "every crystal" }]
  },
  { "id": "done", "name": "Done", "after": "play", "byHand": "Somebody has to take every crystal first" }
]
```

| Word | What |
|---|---|
| `id`, `name`, `about` | How it is called, and what it is for |
| `after` | Another screen whose way is gone first |
| `steps` | Then this: `{ "press": "Play" }` a button by its words, `{ "key": "KeyW", "for": 40 }` a key held for so many pictures, `{ "wait": 30 }`, `{ "do": "..." }` a line of JavaScript inside the game |
| `wait` | How many pictures it stands before it is taken: 45 if nothing is said |
| `saves` | What is saved when the game starts: `{ "progress": "studio/saves/late.json" }`, by the name of the save, from a file in the game |
| `byHand` | Why nothing but a person gets there. It has no picture then |
| `to` | Where it leads: `screen`, and `by` what. A game that goes on by itself leaves `by` empty |

The pictures lie in `.backlot/screens/<id>/` and never in git.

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
