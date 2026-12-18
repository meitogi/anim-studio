# Chat — data

What the chat keeps (attached files ; the transcripts are Claude Code's), what the server holds
while it runs, and what passes over the WebSocket. The page itself : [README.md](README.md).

## Kept

### An attached file — `work/uploads/<name>`

| | |
|---|---|
| Written by | `upload()` in `server/files.mjs`, streamed to `.upload-<16 hex>.part`, then renamed |
| Name | the file's name, each run of spaces turned to one `-`, `fichier` when nothing is left (`mentionName()` in `web/files.js`) ; `name-2.ext`, `name-3.ext`… when taken |
| Lifetime | until the user deletes it (Fichiers) |
| Size limit | 4 GiB |

### A transcript — `claude/projects/-work/<id>.jsonl`

Written by Claude Code itself (one JSON line per event), read back by the SDK's
`getSessionMessages()` when a past session is opened. The chat never writes it.

## In the server's memory

### A session record — `sessions[key]` in `createChat()`

Lost on restart : after one, no session is working.

| Field | Type | Meaning |
|---|---|---|
| `key` | string | the session id, or `new-<n>` until Claude Code gives one |
| `sessionId` | string \| null | the transcript's UUID |
| `project` | string \| null | the project the session belongs to |
| `q`, `input` | object | the running `query()` and its message queue |
| `busy`, `since` | boolean, number \| null | a turn is running, since when (ms) |
| `pending` | object | the questions and plans waiting for an answer, by id |
| `rows` | object | sub-agents and background tasks (session-gate shows them) |
| `context`, `cache` | object | the context gauge and the cache clock (session-gate) |

## Passed

### The WebSocket — `/ws`, page ↔ server, JSON, 1 MiB at most

Page → server :

| Message | When |
|---|---|
| `{ type: 'send', text }` | « Envoyer » |
| `{ type: 'stop' }` | « Stop » |
| `{ type: 'new', project? }` | « Nouvelle session » |
| `{ type: 'resume', sessionId }` | a past session opened, or the page reconnected |
| `{ type: 'answer', id, answers }` | a question card answered |
| `{ type: 'plan', id, approve, feedback }` | « Approuver » / « Refuser » |

Server → page (to the tabs that show the session, or to every tab for `status`, `limits` and
`projects` ; `activity`, `context`, `cache` and `compacted` are session-gate's) :

| Message | Meaning |
|---|---|
| `{ type: 'state', busy, sessionId, project, pending }` | where the shown session is |
| `{ type: 'status', now, sessions: [{ id, running, since, waiting }] }` | which sessions work, which wait for an answer |
| `{ type: 'history', sessionId, messages: [{ role, text }], streaming, running }` | a resumed session's text |
| `{ type: 'user', text }` / `{ type: 'delta', text }` / `{ type: 'assistant-end', error }` | the message, the reply as it streams, its end |
| `{ type: 'tool', name, summary }` | a tool Claude uses : its name and its main argument, cut at 120 characters (none for questions and plans) |
| `{ type: 'projects' }` / `{ type: 'reset' }` | read the projects again (every tab) / clear the chat for an empty session |
| `{ type: 'ask', id, questions }` / `{ type: 'plan', id, plan }` / `{ type: 'answered', id }` | a question, a plan, answered |
| `{ type: 'result', subtype, isError }` | the turn ended |
| `{ type: 'error', message, text? }` | `no-token`, the three-sessions text (with `text` given back), or an error |

```json
{ "type": "ask", "id": "3", "questions": [{ "header": "Fond", "question": "Quel fond ?", "options": [{ "label": "Noir" }, { "label": "Transparent" }], "multiSelect": false }] }
```

### The upload — `POST /api/files/upload?dir=uploads&name=<name>&unique=1`

| | |
|---|---|
| Request | the file as the body |
| 201 | `{ "path": "uploads/logo-2.png", "size": 48213 }` — the name actually used |
| 400 / 403 / 409 / 413 | bad name or not a folder / Claude's home takes no file (`read-only`) / no free name / over 4 GiB |
