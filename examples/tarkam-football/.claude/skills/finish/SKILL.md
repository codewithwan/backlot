---
name: finish
description: How a piece of work on this game is finished - check, commit in the feat/fix form, and put it up in the Studio so the person only has to look and say good or not yet. Use at the end of every change, and at the start of a session to read what the person said.
---

The person looks and judges. Everything else is yours. The whole of it stands in `node_modules/backlot/docs/WORKING.md`.

At the start: `plan_read` and `review_read`. What is "not yet" comes first, with the words of the person.

**Every wish becomes a card before it is made**: `plan_add` with the words of the person as they said them (or in clean words, when `CLAUDE.md` asks for that), one card for each thing in a long message. `plan_move` to doing when you begin.

At the end:

1. `check` passes. If it does not, mend it; never put up something that fails.
2. `git_commit`, one for each thing: `feat(robot): it can swim`, `fix(menu): the button can be reached`.
3. `review_show` with a `title`, a `note` that says what to look at, and `look`: `robot/run` for a thing and its moment, `play` for the game. The same `id` again after a "not yet". `card` names the card it belongs to: then that moves by itself.
4. Say in two or three sentences what waits in the room Check of the Studio, and what you could not judge yourself.

Pushing, a new version (`release` with `make`) and going to another Backlot (`update`): only when the person asks.
