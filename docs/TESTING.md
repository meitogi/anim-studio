> Français : [TESTING.fr.md](TESTING.fr.md)

# Tests — what is tested, at which layer, and what is not

```
npm test                              the whole suite : 56 files, about 26 s
node --test test/network/gateway.test.mjsone file
npm run gate -- --base main           format, style, and only the tests the change reaches
```

The pre-commit hook runs the gate on the staged files, and the whole suite when
code changed. No test calls Claude : none needs a token, none costs anything.

## Files

- [test/](../test/) — one `*.test.mjs` per subject, flat for now ; each feature's tests move to `test/<feature>/`
- [test/tabs-dom.mjs](../test/tabs-dom.mjs) — helper of the screen tests : `web/tabs.js` loaded into a jsdom window
- [test/mock-api/mock.mjs](../test/mock-api/mock.mjs), [test/compose.mock.yaml](../test/compose.mock.yaml), [test/ws-client.mjs](../test/ws-client.mjs) — the mock-API layer
- [features/README.md](features/README.md) — which tests name which feature's files, written by `scripts/feature-map.mjs`
- [dev/rules/tests.md](dev/rules/tests.md) — how to write a test, and how the gate picks the ones to run

## The layers

| Layer | Files | What runs | What it cannot see |
|---|---|---|---|
| **1. Unit** | 20 | One module, in Node : the message parser, the tabs' state, the motion blur's averaging, `bootstrapWork` on a temporary folder, the chat relay with a scripted stand-in for the Agent SDK (`scriptedQuery`), `runtime/check.mjs` with the real gsap. Also the text checks : compose files, install scripts, READMEs, the seccomp profile. | Anything that needs HTTP, a DOM or Claude Code. |
| **2. Screens in jsdom** | 20 | The page's own `web/*.js` and `index.html`, loaded into jsdom as classic scripts (imports dropped, what they import given as globals) ; `fetch` and the WebSocket are stand-ins. Clicks, keys, what the DOM shows. | Layout and CSS rendering, canvas, WebCodecs, a real iframe on the preview origin, real focus. A style rule that hides a button passes here. |
| **3. In-process integration** | 16 | The real server (`server/server.mjs`) or the real gateway, started in the test's process on a free port, driven by real HTTP and WebSocket requests on a temporary `work/`. Origin checks, the files API, the token handling, the allowlist proxy. | Claude Code itself (the SDK is a stand-in), Docker, the sandbox, the two networks. |
| **4. Mock-API compose** | by hand | Both containers, the real Claude Code, pointed at a scripted mock of the Messages API. The only layer where the sandbox, the gateway and the token's path are real. | A real model's behaviour. Not run by `npm test` nor by the hook. |
| **5. Browser suites** | to come | A real Chromium driving the running studio : export, thumbnails, layout, the preview origin. They will live in `test/browser/` behind `npm run test:browser`. | Today nothing in the repository drives a real browser. |

How to tell a file's layer today : it imports `jsdom` (2) ; it starts a server and
calls it (3) ; otherwise 1. The rule kit counts all 56 as its « L1 » : its layers go
by folder (`tests.layers` in [rules.config.mjs](../tools/gate/rules.config.mjs)), and
the tests are flat.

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

## The flaky test

`test/projects/chat-projects.test.mjs:107`, « chat : a session started in a project loads its
CLAUDE.md, is recorded at init, tags what it made » (line 74 before the tree was
reformatted). It fails now and then when the whole suite runs in parallel under
load, and passes when run again or alone :

```
node --test test/projects/chat-projects.test.mjs
```

The cause is not established. When it fails in the pre-commit hook, commit again ;
never skip the hook.

## Not tested

- **Three code files no test reaches** : `gateway/network.js` (the script of the
  « Sites autorisés » page), `scripts/clean-transcript.mjs`, `scripts/dev-forward.mjs`.
  The list is kept by the script : [features/README.md](features/README.md#not-tested).
- **The shipped examples are read, never started.** `test/examples/examples-shipped.test.mjs`
  searches `template/examples/` for a token, a name or a path of the machine that
  made them ; no test runs those 13 animations, nor the wrapper
  `sucre-bocaux/assets/sucre-100g.csv.js`.
- **3D animations** : `runtime/check.mjs` answers « not checkable » for a WebGL
  animation ; only 2D canvas drawing is verified.
- **The real export** : encoding (WebCodecs), muxing (mediabunny) and the blur on a
  real canvas run in no test ; the queue is tested with a stand-in for the encoder.
- **The stylesheets** : loaded by some screen tests, never asserted for what they
  look like.
- **The images** : no test builds the `Dockerfile` or runs `install.sh` /
  `install.ps1` ; their text is checked against the commands the page shows.
- **Claude itself** : no test sends a real message. What a real model does with the
  guide and the skills is judged by hand.
