> Français : [launch.fr.md](launch.fr.md)

# `test/core-split/launch.test.mjs`

The launcher, the app container's command : which app it starts, and what it does when one dies.
Chapter : [README.md](README.md)

## `test/core-split/launch.test.mjs`

Unit with real child processes : `launch`, `listApps`, `pickApp`, `readCore` of `core/launch.mjs`,
on a fake core folder ; each fake app is a `server.mjs` that appends « version, fallback, core
folder » to a `started` file, then waits or exits with 1.

### `listApps / pickApp : the newest valid app ; an app asking another core or another toolkit is refused ; the image is the last resort`

After an update the studio must start the newest app that fits this core, and never one that does
not.

<details><summary>Checks, data, limits</summary>

- **Checks** — `readCore` gives `{ version: '1.0.0', toolkit }` ; an empty volume picks the image ;
  with 0.2.1 in the volume the list is `[0.2.1 volume, 0.2.0 image]` and 0.2.1 is picked, 0.2.0 when
  0.2.1 is marked failed ; 0.2.2 (`core ^2.0.0`) is refused `needs core ^2.0.0`, 0.2.3 (another
  toolkit) `toolkit differs from core`, 0.2.1 still picked ; a folder `0.2.1` whose package says
  0.2.7 is ignored ; an image 0.2.5 wins over a volume 0.2.4.
- **Data** — fake core and apps written in temporary folders.
- **Limits** — the « failed » mark is handed in by the test, not produced by a real failure (the
  next test does that).
</details>

### `` launch : runs the volume app, switches when `current` changes, falls back when the new one dies at start ``

An update that crashes at start must put the previous version back by itself, the studio staying up.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first start writes `0.2.1 - <root>/core` ; after `current` points at a 0.2.2
  that exits at once, the starts read `0.2.1 -`, `0.2.2 -`, `0.2.1 0.2.2` (the fallback is told
  which version died) ; the log holds an early `app-exit` of 0.2.2 ; the launcher does not exit ;
  0.2.1 runs.
- **Data** — fake apps ; a poll of 100 ms, a 3 s grace ; waits up to 8 s.
- **Limits** — that the old process is stopped on the switch is not checked ; the dying app dies at
  once, a slow failure inside the grace is not tried.
</details>

### `launch : the image app exiting ends the launcher (the container restarts)`

When even the image's own app fails, the launcher must exit so Docker restarts the container.

<details><summary>Checks, data, limits</summary>

- **Checks** — an image app 0.2.0 exiting with 1 makes the launcher call `exit(1)` once.
- **Data** — a fake core whose image app dies at start.
- **Limits** — Docker's restart policy itself is not tested ; the launcher is not stopped if the wait
  fails.
</details>
