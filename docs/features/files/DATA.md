# Fichiers — data

Fichiers keeps nothing of its own : it reads and writes your files. What it passes is the
`/api/files` routes. The page itself : [README.md](README.md).

## Kept

### The two roots

| Root | In the container | On your computer | What this feature may do |
|---|---|---|---|
| `work` | `/work` (`WORK_DIR`) | `work/` | everything below, within the delete rules |
| `claude` | `/home/node/.claude` (`CLAUDE_CONFIG_DIR`) | `claude/` | read, edit text, delete files under `memory/` ; no upload |

Temporary files during a write : `.upload-<16 hex>.part` (upload), `.edit-<16 hex>.part`
(editor), in the target's folder, removed on failure.

### In the browser

Each Fichiers tab's place lives with the tabs (`localStorage` `anim-studio.tabs`, its `state` :
`place` `{ root, path, kind }`, `cwd`, `claudeOpen` ; an editor tab : `{ path, root }`). The
« Afficher les fichiers cachés » box is not kept.

## Passed

All routes take `root=work` (default) or `root=claude` ; any other value is 400 `bad-root`.
Answers are JSON `{ error, message, mtime? }` on failure (`message` is the code when there is
no sentence) : 400 `bad-path`, 403 `outside-work`, 404 `not-found`, 500 `failed`, and the ones below. Every change needs the page's own Origin.

| Request | Answer |
|---|---|
| `GET /api/files?dir=<rel>` | `{ root, dir, entries: [{ name, kind, size, mtime, deletable }] }`, folders first |
| `GET` / `HEAD /api/files/raw?path=<rel>[&download=1]` | the bytes, inline or as an attachment ; 206 for a range, 416 out of range ; served under a policy that runs nothing |
| `GET /api/files/zip?dir=<rel>&check=1` | `{ files, bytes }`, or 413 `too-large` with the reason in French |
| `GET /api/files/zip?dir=<rel>` | the zip, streamed |
| `GET /api/files/search?q=<text>&limit=<n>` | `{ entries: [{ path, kind, size, mtime }], truncated }` ; 12 by default, 50 at most ; `work` only |
| `POST /api/files/upload?dir=<rel>&name=<name>[&overwrite=1 \| &unique=1]` | 201 `{ path, size }` ; 409 `exists` / `is-a-dir`, 413 over 4 GiB, 403 `read-only` in Claude's home |
| `DELETE /api/files?path=<rel>` | `{ deleted }` ; 403 `protected` with the reason ; 404 `not-found` |
| `GET /api/files/text?path=<rel>` | `{ path, text, mtime }` ; 415 `not-text`, 413 over 1 MiB |
| `PUT /api/files/text?path=<rel>[&mtime=<ms>][&force=1]` (body : the text) | `{ path, mtime, size }` ; 409 `conflict` with the current `mtime` (or null when deleted meanwhile) |

Every write route (upload, delete, text) answers **403 `protected`**, whoever asks, when its
target is one of the files that decide what `claude` runs (`server/page-guard.mjs`'s `RUNS_CODE` :
the settings, agents, MCP servers, commands, hooks and plugins of `/work`, and `/work/.git`) or,
with `?root=claude`, anything but `CLAUDE.md` and `memory/<file>`. The check runs twice : on the
path the request names, and on the real target just before the write, so a folder turned into a
link meanwhile changes nothing. Reads are untouched.

```json
{ "root": "work", "dir": "animations", "entries": [{ "name": "ouverture-3d", "kind": "dir", "size": null, "mtime": 1765000000000, "deletable": true }] }
```

A path dragged from a row carries `application/x-anim-studio-path` (`animations/x/` for a
folder) : dropped on the chat it types a mention, nothing is uploaded.
