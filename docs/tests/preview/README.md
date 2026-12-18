> Français : [README.fr.md](README.fr.md)

# Preview — the tests (`test/preview/`)

These tests keep Aperçu honest : the check Claude runs before « Animation prête », the Réglages and their save, the step buttons and « Aller à », one frame per tab, and the preview server that must never run code from `/work` in the token's process. Runtime checks run as child processes, screens in jsdom, routes on real local servers.

Feature page : [preview](../../features/preview/README.md) · The book : [README.md](../README.md)

- [check-slow-build](check-slow-build.md) — Child process : `runtime/check.mjs` on the guide's recipe made async, through `test/preview/check-run.mjs` ; about 10 s, alone in its file · 1 test
- [check](check.md) — Child process : `runtime/check.mjs` with the real gsap, on the guide's own recipe and on variants of it, through `test/preview/check-run.mjs` (a temporary folder inside the repo) · 4 tests
- [params-api](params-api.md) — In-process server : the real page server on a free port, `PUT /api/animations/<name>/params` over HTTP on a temporary `work/` ; the preview server for the read side · 3 tests
- [params-dom](params-dom.md) — Screen in jsdom : the real `index.html` with `web/params.js` (and `web/preview.js` for the last test) ; `post`, `state` and `fetch` stubbed ; seven definitions, six types, and saved values · 7 tests
- [params-runtime](params-runtime.md) — Unit : `runtime/anim-runtime.js` (`describeParams`, `mergeValues`, `applyValues`, `handleMessage`, `describe`, `serialRebuild`), with a GSAP-like stand-in timeline that records its calls · 12 tests
- [process](process.md) — In-process server and child process : the real preview process with a trap package in `work/node_modules`, with and without bubblewrap, and the sandbox arguments · 6 tests
- [postcss-config](postcss-config.md) — In-process server : the preview server started over a temporary `work/` that holds a `postcss.config.mjs` · 1 test
- [preview-goto](preview-goto.md) — Screen in jsdom : the real `index.html` with `web/preview.js` (and `web/shortcuts.js`, `web/settings.js` and the tabs through `test/tabs-dom.mjs` for the last test) ; each `anim:seek` to the frame is answered after 1 ms · 5 tests
- [preview-tabs](preview-tabs.md) — Screen in jsdom : the real `index.html` with `web/preview.js` and `web/params.js` ; tab events fired by the test, the frames' `postMessage` recorded and seeks answered · 4 tests
