# Tarkam Football

A 3D game made with [Backlot](https://github.com/codewithwan/backlot). Football between Indonesian villages, five against five. Ten children play for two villages: look at their cards and movements, choose clothes, ball and weather, and press "Play" for a match of two minutes, or until somebody has three goals.

| | With the ball | Without it |
|---|---|---|
| WASD or arrows, or the stick on the screen | run | run |
| Shift, or the stick all the way out | sprint, as long as his breath lasts | sprint |
| J or Z | pass to whom you steer at | play somebody else |
| K, X or Space | shoot: the longer, the harder | take the ball; held down he goes after it by himself |
| L or C | trick, or a turn when you steer aside | slide: far, but he lies there for a moment |
| U, E or V | his own special thing, when the orange bar is full | the same |

Taking the ball: a ring lies around it when somebody else has it. Yellow: near enough, K works about every second time. Green: he let it roll too far, K always works.

The ball out over the side is a throw, over the end a corner or a goal kick. Whoever stands behind the last man when the ball is played to him is offside: a red line shows where. The keeper works by himself; when he has the ball, or for any ball that lies still, you steer where it goes (yellow arrows), J plays it short, K held down plays it far.

Nobody can be pushed aside: whoever runs straight into somebody loses the ball, and sometimes falls. Past him it goes with a trick, a turn or a pass.

**Auto** in the menu, or O during a match: everybody plays by himself, his special thing too. O again and you play on.

"Tarkam" is short for *antar kampung*, "between villages": the small tournaments people in Indonesia play on any field they can find.

## Start

You need [Bun](https://bun.sh) and git. The game lies in the repository of Backlot and uses the engine around it:

```bash
git clone https://github.com/codewithwan/backlot.git
cd backlot && bun install
cd examples/tarkam-football
bun ../../cli.ts studio    # the Studio in the browser: every thing of the game, alive, with its plan, its screens and its numbers
bun ../../cli.ts dev       # the game in a window of the real engine, changes appear at once
bun ../../cli.ts check     # types, and a walk through the game at four window sizes
```

A game of your own that begins with this one, from the folder `backlot`:

```bash
bun cli.ts new ../my-cup "My Cup" --from examples/tarkam-football
```

There `bun run studio`, `bun run dev` and `bun run check` do the same.

**Sounds:** they were made with ElevenLabs, whose terms do not allow handing out the files by themselves, so the game is silent here. `tools/sfx.json` describes all 25 of them. `bun tools/sfx.ts make` makes your own, with an account there and `ffmpeg`. Any MP3 with the right name in `public/assets/sounds/` works too.

| Where | What |
|---|---|
| `backlot.json` | Name, id, icon, which files belong to the game |
| `src/App.tsx` | What is on the screen: React |
| `src/players.ts` | Who the players are, their stats, and how a rating is worked out |
| `src/match/` | A match in numbers only: ball, players, and what they think. A test plays it without a picture |
| `src/ui/` | Pictures on the buttons, and the faces |
| `src/Match.tsx` | What lies over a match: score, stick, buttons, the end |
| `src/world/` | The world: three.js, one file for each kind of thing |
| `src/world/body/` | The bones that all players share, and how a pose becomes bones |
| `src/world/layout.ts` | Where every house, tree and neighbour stands |
| `sculpt/` | Makes all players and the whole village out of formulas, with their pictures: nothing is downloaded |
| `src/world/moves/` | How they stand, run, kick and cheer |
| `src/values.json` | Numbers and colours, with sliders in the Studio |
| `studio/index.ts` | What the Studio shows, one line for each thing |
| `public/` | Pictures (PNG), sounds (MP3), models (GLB) |
| `test/` | Tests, and the walk that `bun run check` takes through the game |

```bash
bun sculpt/index.ts               # makes the players and the village again
bun sculpt/index.ts ujang shop    # only some of them
```

## How it is made

The Studio is where the work is seen. **Plan** is a board with every wish as a card, **Things** shows every player, movement and scene of a match by itself, **Screens** shows every page and which button leads where, and **Check** holds what waits for a "good" or "not yet". The group *Techniques* in Things switches each of the eleven visual techniques off and on, on this field.

Players, village, icons and logo are made by the formulas in `sculpt/`.

In a game of your own Claude Code finds the tools of Backlot by itself, through `.mcp.json`: open its folder and ask for something.

Before players get it, change `id` in `backlot.json` to something of your own, once. The saves of players are kept under it.

## Licence

[MIT](LICENSE), for the code and for everything `sculpt/` makes: players, village, icons and logo.
