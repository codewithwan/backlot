---
name: hud
description: Makes icons, logos, buttons, menus and the HUD of this game, and judges them by a fixed standard before anybody sees them. Use for every icon, logo, badge, button, menu, health bar, score, map, card or screen, when something looks stiff, flat, like a web page or like a template, and when a screen has to fit another window size.
---

A menu is part of the game, not a form over it. It is good when somebody would know the game from one button.

## Before

1. **One sentence of style** out of `CLAUDE.md`: what is the edge, what is the plate, which one colour means "go". If it is not there, write it there.
2. **Two references that are better than you.** Another game of this person counts most. Put yours beside them at the end, at the same size.
3. **The flow first.** Which screens, and which button leads where, in `studio/screens.json`. The person sees it in the room Screens before you polish.

## Icons

- **An icon is a thing, not a sign.** A foot that kicks a ball, not an arrow in a circle. Two or three large shapes, the verb in one of them.
- **Take it out of the world of the game.** The best icon is a photo of something from the game itself: the same material, the same light, an ink line around it. `sculpt/clay.ts` of Tarkam Football does this with shapes as formulas. A model of your own in front of an even background does it too: PNG, see-through, 192 points.
- One light for all of them, from the upper left. One line, equally thick at every icon. One colour for a kind: attack, movement, danger, money.
- The picture fills 80 % of its button. No tile in a tile.
- Where a flat sign is known by everybody (back, pause, sound), it is used, but made of the same stuff.

## Logo

- The name can be read at 120 points wide, and by its outline alone. Letters of your own, or an open font that has been changed: thick, tight, with one idea in them (a ball for an O).
- Two rows at most, a plate behind the second, one ink line around all of it. It has to work on the brightest and on the darkest place of the game.

## HUD

- The middle belongs to the game. Everything stands at the edges, and comes only when it means something.
- **Top left who I am, top middle how it stands, top right where I am, bottom right what I can do**, bottom left how I move. The most used button is the largest and lies under the thumb, the others in an arc around it.
- What moves in every picture (bars, names, dots) is moved without React.
- Every button has five looks: can be pressed, under the mouse, pressed, chosen, locked. Pressing it moves it down and makes a sound, at once.
- A key is a small light cap at the corner. Never over the picture or the name. With a finger there are none.

## Every window

- One size for all: `font-size` on the root follows the window, everything else in `em`. Work out how many `em` the smallest window has, and build for that.
- A high window is another arrangement, not a smaller one: `@media (orientation: portrait)`. The figure in the middle, choices above, the card and the main button below.
- Nothing smaller than a finger (24 points at the very least, 44 where one plays), no text below 9 points.

## Judging it

First what can be measured. `screens_look` takes every screen at four sizes and says what lies outside, is too small, covers something or has too many words; `--sizes 390x844` for a phone held upright. It has to say nothing. Put `fits('shop')` into the walk (`test/walk.js`), then `check` keeps it that way.

Then what needs eyes. Look at the pictures, and give 0, 1 or 2 for each:

| | 2 means |
|---|---|
| **Known at once** | Every icon at 36 points: one look, and I know what it does without its name |
| **One family** | Same light, same line, same material. Nobody could say which one was made last |
| **Of this game** | With the name covered I still know which game it is |
| **What comes first** | With the eyes half closed one thing stands out, and it is the right one |
| **Room** | Edges line up, gaps are equal, nothing is squeezed or lost |
| **Readable** | Over the brightest and the darkest place of the game |
| **Alive** | It answers at once, comes and goes softly, the figure behind it moves |
| **Free middle** | Nothing lies on what one plays with |
| **Every window** | Lying, standing, small, very wide: each looks as if it was made for it |
| **Beside the best** | Next to the reference at the same size: it does not lose |

**It goes up from 17 on, and with no 0.** Below that, mend the lowest first and judge anew, from new pictures. Do not be kind: the first round is usually around 11. Write the points into the note of `review_show`, with the one thing you are still not sure about.

Pictures that help: all icons on one sheet at 150 and at 36 points; the screen made blurred; the screen in grey; yours beside the reference.
