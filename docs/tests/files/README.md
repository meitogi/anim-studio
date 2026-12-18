> Français : [README.fr.md](README.fr.md)

# Fichiers — the tests (`test/files/`)

These tests keep Fichiers inside its two folders : `work/` and Claude's home. Most start the real
studio server in the test's process on a temporary `work/` holding links that point outside, and
call it over HTTP ; one runs the page's own `files.js` in jsdom. No file outside the temporary
folder is touched.

Feature page : [files](../../features/files/README.md) · The book : [README.md](../README.md)

- [files.md](files.md) — `test/files/files.test.mjs` : the list, raw, upload, zip and delete
  routes, against the real server ; one test runs `files.mjs` in a child process (8 tests).
- [files-roots.md](files-roots.md) — `test/files/files-roots.test.mjs` : the two roots,
  « Mes fichiers » and « Claude », against the real server (5 tests).
- [files-search.md](files-search.md) — `test/files/files-search.test.mjs` : the search behind the
  @ list, against the real server (8 tests).
- [files-text.md](files-text.md) — `test/files/files-text.test.mjs` : the editor's read and save
  routes, against the real server (4 tests).
- [protected-writes.md](protected-writes.md) — `test/files/protected-writes.test.mjs` : the files that
  decide what `claude` runs are never written by the studio, against the real server (8 tests).
- [upload-overwrite.md](upload-overwrite.md) — `test/files/upload-overwrite.test.mjs` : sending a
  file whose name is taken, screen in jsdom (3 tests).
