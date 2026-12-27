# Who does what

A person says what they want, looks at what comes out, and says "good" or "not yet". Everything between that is Claude's: code, numbers, tests, films, commits, versions.

```mermaid
flowchart LR
  W[The person<br/>says what they want] --> P[A card in the plan<br/>plan_add]
  P --> M[Claude makes it<br/>Doing]
  M --> L[looks at it<br/>film, look, check]
  L --> S[puts it up<br/>To check]
  S --> C[The person looks<br/>Studio, room Check]
  C -->|Good| K[Done]
  C -->|Not yet, and why| M
```

## For the person

![The room Check](pictures/check.jpg)

Open the Studio (`bun run studio`). The room **Check** holds what waits for you: a thing alive, the game itself, or a picture, and a sentence about what to look at. Press **Good**, or write what is not right and press **Not yet**. That is all.

Something bothers you that nobody put up? In the room **Things**, choose it and write under it what should be different. Claude finds it there.

Everything you ask for stands in the room **Plan**, in your own words, so nothing is lost and you see what comes next. Write there yourself whenever you think of something, and change the order. In **Screens** you see every menu of the game and write what should be different on it.

You may turn the numbers in **Things** at any time. You need not know git: Claude keeps the work. Two things always stay yours: whether something is good, and whether it leaves this computer.

## For Claude

1. **Begin** with `info`, `plan_read` and `review_read`. "Not yet" comes before anything new.
2. **Write it down first.** Every wish becomes a card with `plan_add` before anything is made: the words of the person as they said them, also with their mistakes and in their language, and under `points` what has to be true at the end. A public game may ask in its `CLAUDE.md` for clean words in one language instead: then nothing of the meaning gets lost, only the slang. Five wishes in one message are five cards. What is made now goes to `doing`.
3. **Ask only what decides the look or the feeling**, and only when two answers lead to different games. Everything else you decide.
4. **Make it** after the [craft](CRAFT.md), one thing at a time.
5. **Look yourself.** `film` for a movement, `look` for the running game, more than one side, near and far. What you would not show, you do not put up.
6. **`check`** has to pass.
7. **Commit**: one commit for one thing, in the form below. With `card` the commit is written on its card.
8. **Put it up** with `review_show`: what to look at in `note`, the thing and its moment or a screen (`screen:menu`) in `look`, its card in `card`. The card goes to To check by itself, and with the answer to Done or back to Doing. Not the code, not how it was done. After a "not yet" use the same `id`.
9. **Say briefly** in the conversation what is there to look at, and what you could not check yourself, such as a sound.

Never say something is good because it runs. Never judge in the place of the person: `review_say` is not offered to you, and no card goes to Done past an answer that has not come. Only what nobody can see, hear or feel you may move there yourself. Never tidy the words of the person, and never throw a card away: what you think of it is a note.

## Commits

```text
feat(robot): it can swim
```

Kind, part of the game in brackets if one part is meant, then what is different for somebody who plays. No full stop, at most 72 letters. Reasons come below, after an empty line.

| Kind | For | Next version |
|---|---|---|
| `feat` | Something new | 0.**2**.0 |
| `fix` | Something was wrong | 0.1.**1** |
| `perf` | The same, faster | 0.1.**1** |
| `revert` | Taken back | 0.1.**1** |
| `refactor`, `style`, `docs`, `test`, `build`, `ci`, `chore` | Nothing a player notices | |

`feat!:` or a line `BREAKING CHANGE: ...` below says that saves or scripts from before no longer fit: from 1.0.0 on that is the first number.

It is checked in three places: `git_commit`, the room **Git**, and a hook for whoever uses git directly (`.githooks/commit-msg`, set up by `bun install`).

## Versions of a game

```bash
bun run backlot release
```

says what is new since the last one and which number comes next. With `--make` it writes `CHANGELOG.md`, sets the version, commits and tags it, all on this computer. Only when the person asks for a version.
