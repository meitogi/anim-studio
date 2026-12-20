> Français : [README.fr.md](README.fr.md)

# Shared — the tests (`test/shared/`)

The tests of no single feature : the server's Host and Origin checks, its routes, the chat relay's
core promises, the seccomp profile, and the checks that keep the docs honest — the feature map,
the feature pages, the browser suites' loading and this book. In-process servers, text checks and
scripts run as child processes.

The book : [README.md](../README.md) (shared has no feature page)

- [atlas.md](atlas.md) — the atlas page built by `scripts/atlas.mjs`, in jsdom, and its server, in-process — 4 tests
- [browser-suites.md](browser-suites.md) — `test/browser/run.mjs --check` and `env.mjs`, as a child process — 3 tests
- [feature-map.md](feature-map.md) — `scripts/feature-map.mjs` on the real tree and on made-up ones — 4 tests
- [feature-pages.md](feature-pages.md) — `docs/features/<slug>/` against `PAGE-FORMAT.md`, text check — 3 tests
- [release-gate.md](release-gate.md) — `scripts/release-gate.mjs` with stand-in steps, and the real `docker` asked for a missing image — 8 tests
- [seccomp.md](seccomp.md) — `seccomp.json` against Docker's default, `compose.yaml`, text check — 4 tests
- [server-routes.md](server-routes.md) — the page's places on the real server, in-process — 1 test
- [server.md](server.md) — Host and Origin rules, the chat relay with a stand-in SDK, the server's HTTP and WebSocket — 6 tests
- [test-book.md](test-book.md) — `scripts/test-book.mjs` on the real book and on made-up ones — 4 tests
