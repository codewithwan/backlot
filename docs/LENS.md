# Lens: looking, made for machines

A person wants to look. An AI has to know: is the whole thing in the picture, does the movement jump, is the sound cut off. Lens gives both the same view: a page for the person, and commands without a window that answer with a picture and numbers.

It moves time itself, one sixtieth of a second at a time. So the same thing gives the same pictures twice, on a slow computer too. It needs a Chrome that is already there.

| Command | What you get |
|---|---|
| `rakit things` | Everything there is to look at, with its moments |
| `rakit film robot --moments run,jump` | One picture with all moments in a row, the speed as a curve, red lines where something is wrong, and the same as text |
| `rakit judge` | Only the verdict about movement, the worst first |
| `rakit sounds` | Length, loudness, clicks, silence at the front, a cut end, whether a loop closes |
| `rakit lens film robot --angles front,side,above` | The same from several sides. `rakit lens` has more ways to look than the short commands |
| `rakit lens keep robot`, later `rakit lens compare robot` | Then and now under each other, and a row with only what is different |

## What counts as a fault

| Word | What was measured |
|---|---|
| **jumps** | A part is somewhere else from one picture to the next, much further than its speed explains |
| **stops** | It was fast and stands still at once |
| **appears**, **vanishes** | It is there, or gone, from one picture to the next at full size |
| **shakes** | To and fro in every picture |
| **still** | Nothing moves although it has a `step` |

From these comes a mark out of 100. It says where to look and is no grade: fireworks appear, and that is right. What is meant to be there at once says so with `object.userData.brief = true`.

What it cannot say: whether something is beautiful. For that there is the film and somebody with eyes.

## Without the rest of Rakit

`lens/` uses nothing else of this repository. In a project of any kind: one object of the shape `Target` (`lens/target.ts`), a page with `panel(element, target, openDoor(target))`, and a `lens.json` that says how the page starts. `lens/example` is all of it in 60 lines.
