# Who does what

A person says what they want, looks at what comes out, and says "good" or "not yet". Everything between that is Claude's: code, numbers, tests, films, commits, versions.

```mermaid
flowchart LR
  W[The person<br/>says what they want] --> R[Claude reads what was said<br/>review_read]
  R --> M[makes it]
  M --> L[looks at it<br/>film, look, check]
  L --> S[puts it up<br/>review_show]
  S --> C[The person looks<br/>Studio, room Check]
  C -->|Good| K[kept]
  C -->|Not yet, and why| R
```

## For the person

![The room Check](pictures/check.jpg)

Open the Studio (`bun run studio`). The room **Check** holds what waits for you: a thing alive, the game itself, or a picture, and a sentence about what to look at. Press **Good**, or write what is not right and press **Not yet**. That is all.

Something bothers you that nobody put up? In the room **Things**, choose it and write under it what should be different. Claude finds it there.

You may turn the numbers in **Things** at any time. You need not know git: Claude keeps the work. Two things always stay yours: whether something is good, and whether it leaves this computer.

## For Claude

1. **Begin** with `info` and `review_read`. "Not yet" comes before anything new.
2. **Ask only what decides the look or the feeling**, and only when two answers lead to different games. Everything else you decide.
3. **Make it** after the [craft](CRAFT.md), one thing at a time.
4. **Look yourself.** `film` for a movement, `look` for the running game, more than one side, near and far. What you would not show, you do not put up.
5. **`check`** has to pass.
6. **Commit**: one commit for one thing, in the form below.
7. **Put it up** with `review_show`: what to look at in `note`, the thing and its moment in `look`. Not the code, not how it was done. After a "not yet" use the same `id`.
8. **Say briefly** in the conversation what is there to look at, and what you could not check yourself, such as a sound.

Never say something is good because it runs. Never judge in the place of the person: `review_say` is not offered to you.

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
