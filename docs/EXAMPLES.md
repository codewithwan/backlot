# A game out of another one

```bash
backlot new "Harbour Cup" --from ../island
```

makes a new game out of one that is there: its code, pictures, sounds, tests, things and screens, under a name of its own and at version 0.1.0. Without `--from` it is the small island of the template.

What belongs to the life of the other one stays there:

| Stays there | Why |
|---|---|
| `.git`, `CHANGELOG.md` | Its history |
| `plan.json`, `review.json` | What its person wanted, and said |
| `.backlot`, `.lens`, `node_modules` | What was built and fetched |
| `.env` and everything else that git leaves out | It may be a key |
| `.claude/settings.local.json`, `.claude/launch.json` | They belong to one computer |

The name is changed in `backlot.json`, `package.json`, and wherever the old one stands as a whole in text and code; the files are named at the end. The id changes too, so the saves of the two never meet. In pictures, such as the icon, and where it is written in another way, it is yours to change.

## How a game becomes an example

Any game can be one. It is a good one when somebody can open it and understand it:

1. **Every screen is in `studio/screens.json`**, each with its steps, so the room Screens shows the whole game before anybody played it: `backlot screens_look` says where one does not get to.
2. **Every thing is in `studio/index.ts`** with its moments, and the numbers worth turning in `values`.
3. **`CLAUDE.md` says its style and where things are.** It comes along, and the next Claude begins there.
4. **`backlot check` passes** in a copy: make one with `--from`, and try it. The game itself is only read.
5. **Everything in it may be given away**: pictures, sounds and fonts of others come along as well.

An example inside this repository, such as `examples/tarkam-football`, has no `package.json` of its own: it uses the Backlot around it, with `bun ../../cli.ts` in the place of `bun run backlot`. A new game made from it gets one.

Then its folder is all somebody needs: `backlot new <name> --from <folder>`. If it lies on GitHub, clone it first.
