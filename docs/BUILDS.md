# The finished app

```bash
bun run build
```

It packs the game, seals the script (players find no source in the folder), walks through it, and puts the app together for the computer it runs on. Everything lands in `out` of backlot.json, usually `.backlot/`.

| On | You get | Needs |
|---|---|---|
| macOS, Apple chip | `.app` and `.dmg` | Nothing more |
| Windows | `-setup.exe` and `.zip` | [NSIS](https://nsis.sourceforge.io), and Rust: the icon is part of the program, so it is built there once |
| Linux | `.deb` and `.tar.gz` with an `install.sh` | `dpkg-deb`, and Rust the first time |

A Mac cannot make the Windows app, nor the other way round.

**Not signed.** Apple and Microsoft both want money and an account for that. Until then a downloaded copy has to be allowed once: on a Mac in System Settings, Privacy & Security, **Open Anyway**; on Windows, **More info**, **Run anyway**.

**The seal** keeps out the curious, not somebody determined. Put no secret into a game.

## Pictures of your own

- `icon`: one PNG of 1024 by 1024.
- `assets/splash/logo.svg`: what stands on the screen while the game gets ready. `splash.wgsl` beside it draws a splash of your own.
- `covers`: a folder with `dmg.tiff`, and `side.bmp` (164 by 314) and `head.bmp` (150 by 57) for Windows.
- `forms`: files with the same name as in `build/forms/` take their place, for example an installer in two languages.

## Saves of players

`~/Library/Application Support/<id>`, `%APPDATA%\<id>`, `~/.local/share/<id>`. An update of the game leaves them alone. When a game crashes, `crash-....txt` lies there too; nothing is sent anywhere.
