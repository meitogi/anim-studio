> Français : [README.fr.md](README.fr.md)

# Pages — the tests (`test/pages/`)

These tests keep a page Claude made inside its fence : its own folder to write, `work/` to read,
the studio's calls through a bridge that refuses what touches Claude's rules. The server tests run
the real studio and preview servers on a temporary `work/` ; the screen tests run the page's
scripts in jsdom.

Feature page : [pages](../../features/pages/README.md) · The book : [README.md](../README.md)

- [page-bridge.md](page-bridge.md) — `test/pages/page-bridge.test.mjs` : `web/page-bridge.js`, a
  page's calls to the studio, screen in jsdom (9 tests).
- [page-guard.md](page-guard.md) — `test/pages/page-guard.test.mjs` : what the server refuses to a
  page, against the real server (7 tests).
- [pages.md](pages.md) — `test/pages/pages.test.mjs` : the page served on the preview's address,
  its file API, `runtime/pages-runtime.js`, against the real servers (6 tests).
- [pages-dom.md](pages-dom.md) — `test/pages/pages-dom.test.mjs` : the « Page prête » card and the
  Pages list, screen in jsdom (2 tests).
