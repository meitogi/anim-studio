# Sessions and projects — data

What a project keeps (its folder), what the rail reads (Claude Code's transcripts), what the
browser remembers, and the HTTP routes. The page itself : [README.md](README.md).

## Kept

### A project — `work/projects/<nom>/project.json`

Written only by `save()` in `server/projects.mjs` (tab-indented JSON to `.project-<hex>.json`,
then renamed). Lives until the project is deleted. Every list is de-duplicated when read.

| Field | Type | Meaning |
|---|---|---|
| `title` | string | the title shown, 1 to 120 characters |
| `sessions` | string[] | the session ids (UUID) of the project |
| `animations` | string[] | animation folders, from « Animation prête » lines or « Ajouter à » |
| `pages` | string[] | pages, the same way |
| `plans` | string[] | video plans, the same way |

```json
{ "title": "Nitrites (YouTube)", "sessions": ["2bb9f848-6dcd-4913-a992-2122b5e34a73"], "animations": ["ouverture-3d"], "pages": [], "plans": ["nitrites"] }
```

A folder without a readable `project.json` is not a project ; one whose `project.json` is not
JSON is read as empty, and written again at its next change.

### Its guide — `work/projects/<nom>/CLAUDE.md`

Created once from a template (`# Projet` and a comment saying what to write), never overwritten
by the studio. Edited from the rail's « CLAUDE.md » button ; read by Claude Code at the start of
each session of the project.

### A session — in Claude's home (`claude/`)

| Path | What |
|---|---|
| `projects/-work/<id>.jsonl` | the transcript, written by Claude Code ; the rail reads its last 64 KB for the time |
| `projects/-work/<id>/`, `file-history/<id>/`, `session-env/<id>/`, `debug/<id>.txt` | its other files, deleted with it |

### In the browser — `localStorage`

| Key | Value |
|---|---|
| `anim-studio.projectsFolded` | `{ "<nom>": true }` for each folded group, `-` for « Sans projet » |
| `anim-studio.onlyProject.gallery` / `.pages` / `.videos` | `'1'` or `'0'` : the « Uniquement du projet en cours » box of that view |

## Passed

### HTTP — `/api/projects`

| Request | Answer |
|---|---|
| `GET /api/projects` | `[{ nom, title, sessions, animations, pages, plans, claudeMdMtime }]` (`claudeMdMtime` in ms, or null) |
| `POST /api/projects` `{ title }` | 201, the new project |
| `PATCH /api/projects/<nom>` `{ title }` | 200, the project |
| `PUT` / `DELETE /api/projects/<nom>/<kind>/<item>` | 200, the project ; `kind` is `sessions`, `animations`, `pages` or `plans`. A `PUT` of a session moves it |
| `DELETE /api/projects/<nom>[?sessions=1]` | 200 `{ deleted: "<nom>" }` ; with `?sessions=1` its sessions go first |

Errors are `{ error, message }`, the message in French : 400 `refused` (bad name, bad title,
« Chemin invalide. », « Identifiant de session invalide. »), 400 `bad request` (not JSON), 404
`refused` (unknown project), 405 (wrong method), 413 (body over 16 384 characters), 409 `not-empty` (the folder holds other files — the
message names them —, a session could not be deleted, « Trop de projets portent ce titre. »).

### HTTP — `/api/sessions`

| Request | Answer |
|---|---|
| `GET /api/sessions` | `[{ id, title, lastModified, example }]`, newest first |
| `DELETE /api/sessions/<id>` | `{ deleted: [id], refused: [] }` ; 400 not a UUID, 404 « Session introuvable. », 409 a refusal |
| `POST /api/sessions/delete` `{ ids }` | `{ deleted: [...], refused: [{ id, reason }] }` ; 1 to 500 ids (else 400) ; 415 not JSON, 413 over 64 KB |

### WebSocket

`{ type: 'new', project }` opens a session in a project ; the server's `state` carries the
session's `project`, and `{ type: 'projects' }` tells every tab to read the list again.
