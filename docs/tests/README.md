> Français : [README.fr.md](README.fr.md)

# The test book

Every test of the studio, explained : why it exists in one line, then — folded — what it really
checks, the data it runs on, and what it cannot see. One page per feature, named as in
[features/](../features/README.md) ; the layers and the « Not tested » list are in
[TESTING.md](../TESTING.md).

## How an entry reads

```markdown
## `test/chat/messages.test.mjs`            the test file, and what it loads

### `<the test's name, as the source writes it>`

<Why it exists : one sentence, readable in a few seconds.>

<details><summary>Checks, data, limits</summary>

- **Checks** — what the assertions compare, with the values.
- **Data** — the inputs : inline values, or the fixture, mock or helper by its path.
- **Limits** — what could be broken while it passes, what it does not cover.
</details>
```

Read the first lines of a page to know why its tests exist ; open a block when one of them fails,
or before changing what it guards.

## The chapters

| Chapter | What its tests guard |
|---|---|
| [chat](chat/README.md) | the conversation with Claude : the relay, the messages, the mentions, the background turns |
| [projects](projects/README.md) | the sessions rail, the projects and their `CLAUDE.md` |
| [session-gate](session-gate/README.md) | the chips under the prompt box, the gate, the drafts |
| [token-pin](token-pin/README.md) | the token : stored, unlocked with the code, kept from Claude |
| [gallery](gallery/README.md) | the list of animations, the runtime's seek, the thumbnails |
| [preview](preview/README.md) | Aperçu : the build check, the Réglages, the preview's address |
| [export](export/README.md) | the export bar, the queue, the motion blur |
| [files](files/README.md) | the Fichiers tab : the tree, upload, search, the files API |
| [pages](pages/README.md) | the pages Claude makes : their fence, the Pages tab, the page bridge |
| [plans](plans/README.md) | the plan format and its list |
| [examples](examples/README.md) | the shipped examples : delivered once, never overwritten, read for leaks |
| [skills](skills/README.md) | the Skills tab, the skills shipped in the workspace |
| [network](network/README.md) | the gateway : the allowlist proxy, « Sites autorisés » |
| [terminal](terminal/README.md) | the terminal tab and its process |
| [version](version/README.md) | the version line, the install and update commands, the Aide |
| [core-split](core-split/README.md) | the core / app split, the signed update |
| [packs](packs/README.md) | the packs Claude adds to an animation |
| [layout](layout/README.md) | the tabs, the router, the shortcuts, the Paramètres, the notices |
| [shared](shared/README.md) | the server's checks, the feature map, seccomp, this book |
| [browser](browser/README.md) | the browser suites, run by hand against the running studio |

`node scripts/test-book.mjs` prints how many files and tests each chapter covers.

## The test data

What the tests read besides their own text :

- `test/fixtures/markdown-sample.md` — a Claude reply in Markdown (headings, emphasis, code, a
  link), for the chat's rendering test.
- `test/fixtures/seccomp-default-v27.5.1.json` — Docker's default seccomp profile, the base
  `seccomp.json` is compared with.
- `test/tabs-dom.mjs` — loads `web/tabs.js` into a jsdom window, for the screen tests that need
  the tabs.
- `test/session-gate/page.mjs` — the real `index.html` with `app.js`, `activity.js`, `drafts.js`
  and `gate.js` in jsdom, the WebSocket faked and what the page sends recorded.
- `test/session-gate/recap-transcript.mjs` — a session's stored messages (prompts, edits under
  `/work` and elsewhere, a sub-agent's write) and the studio recap they give.
- `test/preview/check-run.mjs` — runs `runtime/check.mjs` on an animation written in a temporary
  folder.
- `test/packs/store.mjs` — a pack store on disk without npm, as `runtime/anim-pack.mjs` leaves it.
- `test/mock-api/mock.mjs` — a scripted stand-in for the Messages API : the last user text picks
  the script (`ASK`, `ENV`, `SLOW`, `MARKS?`…).
- `test/compose.mock.yaml` — points the stack's Claude Code at that mock, for the mock-API layer.
- `test/ws-client.mjs` — a tiny chat client for that layer, by hand.
- `test/packs/mock-install.mjs`, `test/skills/measure-reload.mjs` — measures, not tests : Claude
  Code against the mock installs a pack, sees an edited skill. Run by hand.
- `test/browser/run.mjs`, `test/browser/env.mjs`, `test/browser/gen-animations.mjs` — the browser
  suites' runner, their paths, and the generator `gallery-scale` asks for first.

## Kept in step

`test/shared/test-book.test.mjs`, in `npm test`, fails when a test file, a test or a browser
suite has no entry here, when an entry names a test that is gone, when an entry has no why line
or no folded block, when a page has no French twin, or when this page does not name a file of the
test data. A new test : `node scripts/test-book.mjs --skeleton <folder>` prints the headings.
