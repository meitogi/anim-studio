> Français : [README.fr.md](README.fr.md)

# Core and app — the tests (`test/core-split/`)

These tests guard the split between anim-studio core (the image) and the app (the code updated in
place) : a signed update installed or refused, the launcher picking and falling back, core's inputs
pinned to its version, the page's update panel. Unit files on temporary folders and fake apps, one
gateway run on a local port, one screen file in jsdom.

Feature page : [core-split](../../features/core-split/README.md) · The book : [README.md](../README.md)

- [archive.md](archive.md) — `test/core-split/archive.test.mjs` : unit, the version rules, the tar
  format, what goes in an app archive ; 4 tests.
- [core-inputs.md](core-inputs.md) — `test/core-split/core-inputs.test.mjs` : unit, the files that
  make core and their recorded hash ; 3 tests.
- [launch.md](launch.md) — `test/core-split/launch.test.mjs` : unit with child processes, the
  launcher and fake apps ; 3 tests.
- [page.md](page.md) — `test/core-split/page.test.mjs` : screen in jsdom, the version line and the
  update panel ; 7 tests.
- [release.md](release.md) — `test/core-split/release.test.mjs` : text checks of the Dockerfile,
  compose files and CI workflow, and the layer comparison ; 4 tests.
- [update-download.md](update-download.md) — `test/core-split/update-download.test.mjs` : unit, the
  measure of what an update downloads ; 3 tests.
- [update.md](update.md) — `test/core-split/update.test.mjs` : unit and one gateway on a local port,
  the signed update path ; 9 tests.
