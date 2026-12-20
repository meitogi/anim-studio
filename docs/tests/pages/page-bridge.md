> Français : [page-bridge.fr.md](page-bridge.fr.md)

# `test/pages/page-bridge.test.mjs`

A page's calls to the studio, through `web/page-bridge.js`. Chapter : [README.md](README.md)

## `test/pages/page-bridge.test.mjs`

Screen in jsdom : the real `index.html` with `copy.js`, `app.js`, `layout.js`, `pages.js`,
`messages.js`, `drafts.js` and `page-bridge.js` (tabs from `test/tabs-dom.mjs`) ; `fetch`, the WebSocket, the
exports queue and the confirmation box are stand-ins that record what they get.

### `bridge : a call from another frame, another origin or an unmarked frame is ignored`

Only a page opened in its own tab may talk to the studio ; an animation, another site or a stray
frame must get no answer.

<details><summary>Checks, data, limits</summary>

- **Checks** — six messages (from the page frame but the studio's origin or `https://example.com`,
  from the preview frame, from a frame without the page mark, with no source, and a `pages:insert`
  from the preview frame) give no reply, no `/api` call, nothing put in the prompt box.
- **Data** — `#preview-frame` of `index.html` ; an iframe added without the page-frame class.
- **Limits** — a frame marked as a page but for another page name is not tried.
</details>

### `bridge : each family answered — animations, files, plans and sessions, pages and views, info`

Every studio function a page can call must answer with the studio's data, and be marked as coming
from that page.

<details><summary>Checks, data, limits</summary>

- **Checks** — the five list calls and `studioInfo` return exactly the stubbed answers, every `/api` call carries page
  `outil` ; `writeParams` → PUT `/api/animations/intro/params` `{"titre":"B"}` ; `exportAnimation`
  reads `params.json` then queues `{ name: 'intro', format: 'webm', values: { titre: 'Sauvé' }… }` ;
  `writeWork`, `uploadWork`, `downloadFolder` build the expected upload and zip URLs ; `openView('terminal')`,
  `readToken`, `__proto__`, `openAnimation('../CLAUDE.md')` and a `gif` export are refused with
  their messages.
- **Data** — the `ANSWERS` table in the test ; `addExport` and `cancelJob` replaced by stubs.
- **Limits** — the real export queue and the real reading of params are not run ; most checks look
  at the last call made.
</details>

### `bridge : startSession opens a new session and puts the prompt in the box, unsent ; allowed while Claude answers, refused when 3 sessions run`

A page may prepare a session for you, but must never send a prompt itself, nor start a fourth session.

<details><summary>Checks, data, limits</summary>

- **Checks** — `startSession('Crée la séquence 2 du plan nitrites')` → ok, the socket gets exactly
  `[{ type: 'new' }]`, the text is in the box, `#messages` empty ; with 2 sessions running,
  `openSession` and `startSession` still work ; with 3, `startSession` fails with exactly
  `Claude travaille déjà dans 3 sessions : réessaie quand l'une d'elles a fini.` and nothing is sent.
- **Data** — status messages with `running: true`, fed through the page's own receive.
- **Limits** — only 2 and 3 running sessions are tried ; waiting sessions are not.
</details>

### `bridge : startSession from a session with an id — the prompt survives the server’s reset, that session keeps its draft`

A page's « Lancer » while the chat shows a saved session : the prompt must still be in the box once
the new session is shown, and the old session's draft must not be touched.

<details><summary>Checks, data, limits</summary>

- **Checks** — session A shown, `Brouillon de A` typed ; `startSession('TEST-LANCER')` sends exactly
  `[{ type: 'new' }]` ; after the server's `reset` and `state` (no id), the box holds exactly
  `TEST-LANCER`, `draftOf(A)` is still `Brouillon de A`, the box is focused with the caret at the end.
- **Data** — a fixed session id ; the server's answers fed through the page's own receive.
- **Limits** — the server's messages come right after the call, not 1.5 s later as on a real stack
  (the order is what matters, and it is the same).
</details>

### `bridge : startSession from a new session — the text typed there stays, the prompt after it`

Text you typed in a new session and did not send is not lost when a page starts another one.

<details><summary>Checks, data, limits</summary>

- **Checks** — a new session shown, `Pas encore envoyé` typed ; after `startSession('TEST-LANCER')`
  and the server's `reset` and `state`, the box holds exactly `Pas encore envoyé\nTEST-LANCER`.
- **Data** — the server's answers fed through the page's own receive.
- **Limits** — trailing blank lines of the typed text are dropped, not checked here.
</details>

### `bridge : a deletion waits for the person's confirmation, naming the page and the path`

A page must never delete your work without you saying yes, and the question must say which page
asks and what goes.

<details><summary>Checks, data, limits</summary>

- **Checks** — `deleteWork('uploads/a.txt')` asks once, naming `uploads/a.txt` and `« outil »`, no
  call before the answer ; « no » → reply `{ ok: false, error: 'La personne a annulé.' }`, no call ;
  `deleteAnimation('intro')` asks, « yes » → exactly one DELETE `/api/files?path=animations%2Fintro`
  from page `outil`.
- **Data** — a confirmation stub whose promise the test settles.
- **Limits** — an approved deletion is tried through `deleteAnimation` only.
</details>

### `bridge : a protected write is refused before any request or confirmation`

A page must not be able to change what Claude is allowed to do, even by spelling the path another
way.

<details><summary>Checks, data, limits</summary>

- **Checks** — seven calls (`writeWork` on `.claude/settings.json`, `.claude/./Settings.Local.JSON`,
  `notes/../.claude/agents/x.md`, `.mcp.json`, an upload of `settings.local.json` into `.claude`,
  `deleteWork` of `.claude` and of an agent) fail with `règle ce que Claude a le droit de faire` ;
  no `/api` call, no question asked.
- **Data** — a jsdom `Blob`.
- **Limits** — refusals only ; an allowed path next to them is not tried here.
</details>

### `bridge : the local check agrees with the server's list and matcher`

The page's quick refusal and the server's must agree, or one would let through what the other
forbids.

<details><summary>Checks, data, limits</summary>

- **Checks** — the bridge's `PROTECTED` equals the server's, in order ; for 11 paths (`.claude`,
  `.CLAUDE/agents/a.md`, `''`, `.mcp.json`, `.claude/settings.json.`, `notes/settings.json`,
  `mcp.json`…) the bridge's `isProtected` equals the server's on `/work/<path>`.
- **Data** — `server/page-guard.mjs` imported by the test.
- **Limits** — the paths are always compared under `/work/` ; the server's other spellings are in
  `page-guard.test.mjs`.
</details>

### `bridge : pages-runtime 1's two messages still work, from a page frame only`

Pages made with the first runtime must keep working : insert a text in the box, open an animation.

<details><summary>Checks, data, limits</summary>

- **Checks** — `pages:insert` `Bonjour` and `pages:open-animation` `intro` are applied ; `..`, a
  20001-character text and a non-text are ignored ; the box holds `Bonjour`, nothing sent, no reply.
- **Data** — messages posted from the page frame.
- **Limits** — the length limit is tried one character above it.
</details>

### `bridge : projects — list, create, move a session (in, out), tag, untag, delete after the person's « Supprimer », startSession in a project`

A page may organise your projects, with the same paths as the studio, and deleting one still asks
you.

<details><summary>Checks, data, limits</summary>

- **Checks** — `createProject` → POST `/api/projects` `{"title":"Shrinkflation"}` ; `moveSession`
  in → PUT, out → GET then DELETE of the session ; `tagItem` / `untagItem` → PUT / DELETE ; kind
  `session` and project `../x` refused ; `deleteProject` asks exactly
  `Supprimer le projet « nitrites » ? La page « outil » le demande.` then DELETE ; `writeWork` on a
  project's `CLAUDE.md` with mtime 12.5 → PUT on the text route ; `startSession` in a project sends
  `{ type: 'new', project: 'nitrites' }` ; `Pas Bon` refused.
- **Data** — the stubbed project `nitrites` holding session `s1` ; the confirmation answers yes.
- **Limits** — « out » is checked by the order of its two calls (method and path only).
</details>

### `bridge : a deleteProject the person cancels sends nothing`

Answering « Annuler » to a page's request to delete a project must leave the project.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the confirmation answering no, `deleteProject('nitrites')` → ok false, error
  exactly `La personne a annulé.`, no call.
- **Data** — the confirmation stub.
- **Limits** — a confirmation that throws is not tried.
</details>
