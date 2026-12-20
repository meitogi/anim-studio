> Français : [sessions.fr.md](sessions.fr.md)

# `test/projects/sessions.test.mjs`

Deleting sessions : every file of that session and nothing else, and never one Claude is working in.
Chapter : [README.md](README.md)

## `test/projects/sessions.test.mjs`

In-process : the real `server/server.mjs` over HTTP, with `server/chat.mjs` (the SDK's query a stand-in that holds its turn until released), `server/projects.mjs` and `server/sessions.mjs` on a temporary `work/` and Claude home. Each session is six entries : transcript, `subagents`, `tool-results`, `file-history`, `session-env`, `debug`.

### `DELETE /api/sessions/<uuid> : every file of that session gone, nothing of the others ; out of project.json`

Deleting a session frees its space completely and touches no other session's history.

<details><summary>Checks, data, limits</summary>

- **Checks** — 200 `{ deleted: [S1], refused: [] }` ; none of S1's entries left, all six of S2's kept ; `history.jsonl` still `kept\n` ; nitrites now `[S2]` ; again : 404 « Session introuvable. ».
- **Data** — S1 and S2 made by `makeSession`, both in project `nitrites`.
- **Limits** — idle sessions only.
</details>

### `POST /api/sessions/delete { ids } : several at once ; unknown ones refused by name, the rest deleted`

A batch delete removes what it can and says which ones it could not.

<details><summary>Checks, data, limits</summary>

- **Checks** — `{ ids: [S1, S3, S4] }` : 200, `deleted` `[S1, S3]`, `refused` `[{ id: S4, reason: 'Session introuvable.' }]` ; S2 whole.
- **Data** — S1, S2, S3 made, S4 never.
- **Limits** — « not found » is the only reason tried here.
</details>

### `Origin : a foreign or missing Origin is refused (403) and nothing is deleted`

Another website open in the browser cannot erase the person's sessions.

<details><summary>Checks, data, limits</summary>

- **Checks** — `http://evil.example` and no Origin : 403 on both routes ; S1's six entries stay.
- **Data** — one session.
- **Limits** — localhost on another port is not tried ; the 403 body is not read.
</details>

### `ids : not a uuid, a path, an empty or too long list, not JSON — 400, nothing deleted`

A crafted id can never reach a file outside the session's own.

<details><summary>Checks, data, limits</summary>

- **Checks** — `nope`, `..%2F..%2Fhistory`, `<S1>.jsonl`, `<S1>%2F..` : 400 « Identifiant de session invalide. » ; ids `[]`, `['../x']`, `[S1,'x']`, `[S1, 3]`, `'all'`, `MAX_IDS + 1` : 400 ; bodies `{`, `not json`, `{"ids":[`, `''` posted as JSON : 400 `{ error: 'bad request' }` ; `GET` 405 ; S1 whole.
- **Data** — `MAX_IDS` from `server/sessions.mjs`.
- **Limits** — a malformed body is tried with four shapes only (`{`, `not json`, `{"ids":[`, empty) ; none is a valid JSON of the wrong type.
</details>

### `links : a transcript or a session folder that is a link, or a link in place of a folder of Claude's home — refused, nothing followed`

A symbolic link planted in Claude's home cannot turn a delete into the loss of a file elsewhere.

<details><summary>Checks, data, limits</summary>

- **Checks** — transcript linked outside : 409 « … est un lien… », the outside file still `precious\n` ; `file-history/<S2>` linked : 409, outside kept ; `session-env/` itself linked : 409 « session-env/ est un lien… ».
- **Data** — an `outside` folder and `symlinkSync`.
- **Limits** — three link places ; none on `projects/` or `subagents/`.
</details>

### `the session running a turn : 409 with the reason, kept ; in a batch the others go`

The session Claude is answering in cannot vanish under it.

<details><summary>Checks, data, limits</summary>

- **Checks** — during the turn : 409 « Claude répond dans cette session… », files kept ; a batch `[S9, S2]` deletes S2 and refuses S9 ; after the turn : 200, files gone, a `reset` sent, the state back to no session.
- **Data** — the query stand-in and its `release()`.
- **Limits** — a fixed 20 ms wait after the release.
</details>

### `the open idle session (resumed, no token) : deleted, the chat starts a new empty session`

Deleting the session on screen leaves the person in a clean new one, not a broken view.

<details><summary>Checks, data, limits</summary>

- **Checks** — S1 open : `{ deleted: [S1], refused: [] }` and the state's session `null` ; deleting another session sends the chat nothing.
- **Data** — S1, S2, S3 ; no token, so no turn runs.
- **Limits** — that S2 stays open is read as « nothing sent ».
</details>

### `DELETE /api/projects/<nom>?sessions=1 : its sessions deleted, then the folder ; without, the sessions stay`

Deleting a project with its sessions removes both ; without the tick the sessions are kept.

<details><summary>Checks, data, limits</summary>

- **Checks** — `nitrites?sessions=1` : 200, the folder and S1, S2 gone ; `autre` without : 200, S3's six entries stay.
- **Data** — two projects.
- **Limits** — the page's tick is tried in the page test.
</details>

### `a project with a written CLAUDE.md : refused before any session is deleted`

A refused project delete leaves everything in place, sessions included.

<details><summary>Checks, data, limits</summary>

- **Checks** — `CLAUDE.md` « # Mes règles » : 409, S1's six entries stay, nitrites still `[S1]`.
- **Data** — one session, one written file.
- **Limits** — the 409 message is not read.
</details>

### `a project whose session runs a turn : 409, the project kept`

A project cannot be deleted while Claude works in one of its sessions.

<details><summary>Checks, data, limits</summary>

- **Checks** — nitrites `[S9]` during the turn : 409 « … Le projet est gardé… », `project.json` and S9's files stay.
- **Data** — the query stand-in.
- **Limits** — the message is matched by a fragment.
</details>

### `a page (X-Anim-Page) deletes no session — alone, in a batch, or with a project`

A page Claude made, open in the studio, cannot delete the person's sessions.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `x-anim-page: outil`, four requests (one, a batch, a project with `sessions=1` and `=0`) : 403 « Une page ne supprime pas de sessions. » ; S1 and the project stay.
- **Data** — the header on a localhost request.
- **Limits** — the page is known by that header alone.
</details>
