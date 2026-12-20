> Français : [README.fr.md](README.fr.md)

# Packs — the tests (`test/packs/`)

These tests guard the packs Claude adds to an animation : the catalogue, the `anim-pack` command, how
an import finds a pack, Paramètres › Stockage, and above all that the Claude-writable store never
reaches the server holding the token. Unit files, the real server and preview on local ports, one
screen file in jsdom. Shared data : `test/packs/store.mjs`.

Feature page : [packs](../../features/packs/README.md) · The book : [README.md](../README.md)

- [api.md](api.md) — `test/packs/api.test.mjs` : unit and the real server on a local port, the
  store's list, last use and removal ; 7 tests.
- [catalogue.md](catalogue.md) — `test/packs/catalogue.test.mjs` : unit, `runtime/packs.json` against
  the toolkit ; 3 tests.
- [command.md](command.md) — `test/packs/command.test.mjs` : unit with a stand-in npm, Claude's
  `anim-pack` command ; 4 tests.
- [isolation.md](isolation.md) — `test/packs/isolation.test.mjs` : text checks and a child Node
  process, the store kept off the server's module paths ; 3 tests.
- [record.md](record.md) — `test/packs/record.test.mjs` : the reader against a FIFO, a link, a folder
  and a huge file in the store, the server in a child process ; 4 tests.
- [resolve.md](resolve.md) — `test/packs/resolve.test.mjs` : the build check, the preview and
  `check.mjs` resolving a pack import ; 3 tests.
- [storage-dom.md](storage-dom.md) — `test/packs/storage-dom.test.mjs` : screen in jsdom, Paramètres ›
  Stockage ; 4 tests.

By hand, not in `npm test` : `test/packs/mock-install.mjs` has Claude Code, against the mock API,
install a pack from the real npm registry and build an animation with it (about 30 s, network).
