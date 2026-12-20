> Français : [README.fr.md](README.fr.md)

# Pages (`pages`)

![The Pages list opens a page in its own tab, in a frame on the preview origin ; the page reads and writes its own folder work/pages/<name>/ through the page file API, and asks the studio for the rest through the bridge, whose /api calls carry X-Anim-Page so that the studio server's page guard allows only what a page may do](schema.png)

Pages are small web tools Claude makes for you in `work/pages/<name>/` — a picker, a checker, a
notebook. Each opens in its own tab. A page keeps its files in its folder, and can ask the studio
for more (list animations, write a file, start a session) through a guarded bridge.

## How it fits

The picture is not one sequence : a page has two ways out of its frame.

- **Opens** — the « Pages » button lists the pages (newest first) ; « Toutes les pages » opens the
  Pages tab, `P` too. A page opens in its own tab, from the list, a chat card « Page prête :
  [titre](/pages/<nom>/) », a `@` chip or the « + » list. It runs in a frame on the preview
  origin, like an animation, under a content security policy that lets it send nothing out of
  the browser. « Recharger » loads it again.
- **Its own folder** — with `readFile()` and `writeFile()` of `/pages-runtime.js`, the page reads
  and writes files in `work/pages/<name>/` through the preview origin's page file API : 16 MiB a
  file, no symbolic link, never above the folder. It can also read anything in `work/`.
- **The bridge** — for the rest, the page asks the studio page (`pages:call`). The bridge checks
  the arguments, asks you before any deletion (« La page « nom » le demande. »), and calls the
  studio's own routes with the header `X-Anim-Page`. It can list and open animations, write
  Réglages, write or upload files in `work/`, queue an export, put text in the prompt box, open
  a new session with a prompt (never sent for you), and manage projects.
- **The guard** — on the studio server, a call with `X-Anim-Page` may always read, but never touch
  the token, never write in Claude's home, never delete sessions, never write a protected file
  (Claude's settings, its agents…) ; a write route the guard does not know is refused.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The Pages list and tabs | the page | the header menu, the Pages tab, one frame per page |
| The page | a frame on the preview origin | the tool itself, with `/pages-runtime.js` |
| The page file API | the `app` container, preview origin | `/_pages/<name>/files/…` read and write, `/_pages/<name>/work/…` read |
| The bridge | the studio page | relays a page's calls, asks before deleting |
| The page guard | the `app` container | refuses what a page may not do on `/api/` |

### The data

A page's data are the files of its folder. The studio keeps no list : it reads `work/pages/` at
each request. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/pages.mjs` — `listPages(work)` (folders with an `index.html`, title from the first
  64 KB), `handlePagesList()` (`GET /api/pages`), `handlePagesApi()` : `pageRoot()`, `ownPath()`,
  `readOwn()`, `writeOwn()` (temporary file renamed), `deleteOwn()`, `readWork()`.
- `server/page-guard.mjs` — `pageRefusal(req, path, work)`, `writeTarget()` (the write routes a page may
  use and the file each one touches), `isProtected()`.
- `web/pages.js` — the list, the header menu, `ensure()` (a page's tab and frame).
- `web/page-bridge.js` — `FNS` (every function a page may call), `answer()`, `confirmed()`,
  `writable()`, `api()` (adds `X-Anim-Page`).
- `runtime/pages-runtime.js` — `readFile`, `writeFile`, `listFiles`, `deleteFile`, `readWork`,
  `listWork`, and one function per bridge call (through its private `ask()`) ; first line `pages-runtime 3`.
- `template/pages/exemple/` — « Carnet de notes », the sample page.
- Outside the feature : `startPreview()` and its policy in `server/gallery.mjs`, `confirmBox()`
  in `web/confirm.js`, `newSession()` and `compose()` in `web/app.js`, `anim:carry` in
  `web/drafts.js` (`startSession`'s prompt waits for the new session to be shown, then goes in its box).

### Formats

- The routes, the bridge's messages : [DATA.md](DATA.md).
- The page's frame : `sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"`.
- Bridge limits : a prompt 20 000 characters, a name 255, a project title 120.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/pages/](../../tests/pages/README.md)
- `test/pages/pages.test.mjs` — the page under its policy, the file API (write, read, list,
  delete, refusals), `/work` read-only, `GET /api/pages`, the runtime against the real server.
- `test/pages/page-guard.test.mjs` — every protected path, Claude's home, the token, path
  spellings, the allowed writes.
- `test/pages/page-bridge.test.mjs` — other frames ignored, each family of calls, the
  three-sessions refusal, confirmations, protected writes refused before any request.
- `test/pages/pages-dom.test.mjs` — the « Page prête » card and the Pages tab.
- Not tested : `downloadFile()`, the sample page `template/pages/exemple/`.

### Invariants

- A page runs only on the preview origin, never in the studio page.
- The file API writes only inside the folder its address names, never through a link.
- A page never reaches the token, never writes in Claude's home or a protected file, never deletes a session.
- Every deletion a page asks the studio for waits for your OK (in its own folder, `deleteFile()`
  does not ask) ; a prompt a page prepares is never sent for you.

</details>
