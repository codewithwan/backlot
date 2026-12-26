# Moves

A file here is named after a version, such as `0.3.0.ts`, and exists only when a game has to change something to go to that version. Its default export gets the game (`Project` of `build/project.ts`), changes what is needed and says in one sentence what it did. `backlot update` runs those after the version a game had before, in order. Going back is done with git, so a move never has to be undone by code.
