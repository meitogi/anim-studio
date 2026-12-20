> Français : [TESTING.fr.md](TESTING.fr.md)

# Tests — what is tested, at which layer, and what is not

```
npm test                              the whole suite : 70 files, about 20 s
npm run test:view                     the same, watchable : wtf test watch, from another terminal
npm run test:feature -- projects      one feature's folder, test/projects/, through the view
node --test test/network/*.test.mjs   one folder, plain (node takes a glob, not a folder)
npm run test:browser                  the browser suites, against the running studio
npm run gate -- --base main           format, style, and only the tests the change reaches
npm run gate:release                  before a tag : the gate since the last tag, then the sandbox cases in the app image (-- --full : everything)
```

The pre-commit hook runs the gate on the staged files, and the whole suite when
code changed. Its runs show in `wtf test watch` like `npm run test:view` does (the
gate prints the same report). No test calls Claude : none needs a token, none costs anything.

## Files

- [test/](../test/) — one folder per feature, named as in [features/](features/README.md) :
  `test/chat/`, `test/projects/`, `test/preview/`… ; `test/shared/` for the tests of no
  single feature (the server's origin checks, the feature map, seccomp) ;
  `test/core-split/` for the update measure
- [test/browser/](../test/browser/) — the browser suites, never run by `npm test`
- [test/tabs-dom.mjs](../test/tabs-dom.mjs) — helper of the screen tests : `web/tabs.js` loaded into a jsdom window
- [test/mock-api/mock.mjs](../test/mock-api/mock.mjs), [test/compose.mock.yaml](../test/compose.mock.yaml), [test/ws-client.mjs](../test/ws-client.mjs) — the mock-API layer
- [features/README.md](features/README.md) — which tests name which feature's files, written by `scripts/feature-map.mjs`
- [tests/](tests/README.md) — the test book : every test, why it exists, what it checks, what it cannot see
- [dev/rules/tests.md](dev/rules/tests.md) — how to write a test, and how the gate picks the ones to run

A new test goes in its feature's folder ; `npm test` and `test:view` find
`test/*/*.test.mjs`, and `wtf test watch` / `wtf test map` show it under that folder.

## The layers

| Layer | Files | What runs | What it cannot see |
|---|---|---|---|
| **1. Unit** | 27 | One module, in Node : the message parser, the tabs' state, the motion blur's averaging, `bootstrapWork` on a temporary folder, the chat relay with a scripted stand-in for the Agent SDK (`scriptedQuery`), `runtime/check.mjs` with the real gsap. Also the text checks : compose files, install scripts, READMEs, the seccomp profile. | Anything that needs HTTP, a DOM or Claude Code. |
| **2. Screens in jsdom** | 26 | The page's own `web/*.js` and `index.html`, loaded into jsdom as classic scripts (imports dropped, what they import given as globals) ; `fetch` and the WebSocket are stand-ins. Clicks, keys, what the DOM shows. | Layout and CSS rendering, canvas, WebCodecs, a real iframe on the preview origin, real focus. A style rule that hides a button passes here. |
| **3. In-process integration** | 17 | The real server (`server/server.mjs`) or the real gateway, started in the test's process on a free port, driven by real HTTP and WebSocket requests on a temporary `work/`. Origin checks, the files API, the token handling, the allowlist proxy. | Claude Code itself (the SDK is a stand-in), Docker, the sandbox, the two networks. |
| **4. Mock-API compose** | by hand | Both containers, the real Claude Code, pointed at a scripted mock of the Messages API. The only layer where the sandbox, the gateway and the token's path are real. | A real model's behaviour. Not run by `npm test` nor by the hook. |
| **5. Browser suites** | 32 | A real Chromium (the agent browser) driving the running studio : tabs, gallery, export, layout, the preview origin, the walk through a release. `npm run test:browser`. | A real model (they use the studio's examples), the person's own browser. |

How to tell a file's layer : it builds the page in jsdom (2) ; it starts a server
and calls it (3) ; otherwise 1. The rule kit's « L3 Screens » is layer 2, found by
what a test or its helper imports, and its « L4 Browser » is `test/browser/`
(`tests.layers` in [rules.config.mjs](../tools/gate/rules.config.mjs)) ; the rest
counts as its « L1 ». The kit's `tests.map` links what its import graph cannot see :
the `web/` files the screen tests read as text, the scripts the tests spawn.

**A screen test strips imports with one regular expression**,
`/^import\b[^'"]*['"][^'"]*['"]/gm` : it survives an import the formatter wrapped
over several lines. Keep that exact form in a new screen test.

### The mock-API layer, by hand

```
docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
node test/ws-client.mjs '{"type":"send","text":"ASK"}'
docker compose -p anim-studio up -d --remove-orphans
```

The last command goes back to the real API. The last user text picks the mock's
script : `ASK` (an AskUserQuestion), `ENV` (a Bash call that dumps the environment,
`/proc/*/environ` and `ls /` — how a leaked token would show), `RUN: <command>`,
`SLOW` (a long stream, to try Stop), `MARKS?` (which `CLAUDE.md` files Claude Code
sent), `PRETE` (a reply ending with an « Animation prête » line) ; anything else
gets a short reply. The mock logs every request, so a test can search it for a
token.

### The browser suites

```
npm run test:browser                  every suite, one after the other
npm run test:browser -- tabs goto     the suites named
npm run test:browser -- --check       loads every suite without a browser
```

They need the studio running from this checkout (`docker compose -p anim-studio up
-d`) and **change its `work/`** (they write animations, sessions, exports). The
suites exporting `meta` are driven by the visual-loop's `e2e.mjs` in the agent
browser, instance `b` (`CDP_INSTANCE` for another) ; `page-jsdom.mjs` runs the page
in jsdom against the stack started with the mock API ; `gen-animations.mjs` is the
generator `gallery-scale` asks for first. Proofs go to `.tmp/proofs/<suite>/`.

The studio's address is `STUDIO_URL` (default `http://localhost:26300`) ; the preview is
its port + 1, Sites autorisés + 2 (`test/browser/env.mjs`). A suite runs only when the
agent browser opens that address : its `origins` line (`agent-browser -i b status`) must
hold it — the browser pool's ports do (25003–25005, the stack started with
`ANIM_STUDIO_PORTS=25003-25005`, see the app's `CLAUDE.md`) :

```
STUDIO_URL=http://localhost:25003 CDP_INSTANCE=a npm run test:browser
```

Otherwise the suite is listed as « not run », with that reason ; the script never
widens the list. `-- --check` still proves each one loads.
`test/shared/browser-suites.test.mjs`, in `npm test`, runs that check.

## The flaky test, fixed

`test/projects/chat-projects.test.mjs:107`, « chat : a session started in a project
loads its CLAUDE.md, is recorded at init, tags what it made », failed now and then
when the whole suite ran in parallel. The chat writes `project.json` twice without
waiting (the session at its init, what it made at its result), and the test read the
file 20 ms after the turn : on a loaded machine the second write came later. It now
waits for the two « projects » messages each write ends with. Before : 8 of 24
parallel runs of the file failed ; after : 48 of 48 passed, and 3 parallel
whole suites.

## The slow test, split

`test/preview/check.test.mjs` took 26 s, the whole suite's wall : two of its cases
waited out the check's own timers. The animation with no `register()` now runs with
`ANIM_CHECK_READY_MS=1500` (`runtime/check.mjs` waits 15 s by default) ; the async
`build()` case waits the runtime's 10 s in its own file,
`test/preview/check-slow-build.test.mjs`, beside the others.

## Not tested

- **Three code files no test reaches** : `gateway/network.js` (the script of the
  « Sites autorisés » page), `scripts/clean-transcript.mjs`, `scripts/dev-forward.mjs`.
  The list is kept by the script : [features/README.md](features/README.md#not-tested).
- **The browser suites have not run in 0.2** : the agent browser does not open the
  studio's address yet (above).
- **The shipped examples are read, never started.** `test/examples/examples-shipped.test.mjs`
  searches `template/examples/` for a token, a name or a path of the machine that
  made them ; no test runs those 13 animations, nor the wrapper
  `sucre-bocaux/assets/sucre-100g.csv.js`.
- **The preview's sandbox, in `npm test`** : `test/preview/process.test.mjs` skips its
  bubblewrap case where bubblewrap is not installed (the dev container) ; it runs in the
  app image, by hand ([the command](features/token-pin/SECURITY.md#the-previews-process--what-it-reaches-measured)).
- **3D animations** : `runtime/check.mjs` answers « not checkable » for a WebGL
  animation ; only 2D canvas drawing is verified.
- **The real export** : encoding (WebCodecs), muxing (mediabunny) and the blur on a
  real canvas run in no unit test ; the queue is tested with a stand-in for the
  encoder, the real one only by the browser suites `queue` and `export-look`.
- **The stylesheets** : loaded by some screen tests, never asserted for what they
  look like.
- **The images** : no test builds the `Dockerfile` or runs `install.sh` /
  `install.ps1` ; their text is checked against the commands the page shows.
- **Claude itself** : no test sends a real message. What a real model does with the
  guide and the skills is judged by hand.
