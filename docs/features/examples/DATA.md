# Examples — data

What the delivery keeps (one record) and what it copies (owned by the user from then on). No
route, no message : it runs once per start, in the server. The page itself : [README.md](README.md).

## Kept

### The record — `work/.anim-studio/delivered.json`

| | |
|---|---|
| Written by | `deliverExamples()` in `server/examples.mjs`, tab-indented, only when something was delivered |
| Read by | the same, at each start ; and `GET /api/sessions` (the rail's `example` flag, and a session's date never older than its delivery) |
| Lifetime | as long as `work/` ; without it, examples you deleted would come back |

| Key | Value |
|---|---|
| `animations/<name>` | ISO time of the delivery |
| `sessions/<id>` | the date given to the conversation (see below) ; the delivery time when the file already existed |
| `projects/<nom>` | ISO time of the delivery |

```json
{ "delivered": { "animations/exemple": "2026-12-18T10:00:00.000Z", "sessions/2bb9f848-6dcd-4913-a992-2122b5e34a73": "2026-12-18T09:59:59.000Z", "projects/exemples": "2026-12-18T10:00:00.000Z" } }
```

### The copies

| From the image | To | When |
|---|---|---|
| `template/animations/exemple/`, `template/examples/animations/<name>/` | `work/animations/<name>/` (whole folder) | key absent and no folder of that name |
| `template/examples/sessions/<id>.jsonl` | `claude/projects/-work/<id>.jsonl` | key absent, no such file, and Claude's home exists |
| `template/examples/projects/exemples/` | `work/projects/exemples/` : `CLAUDE.md` copied, `project.json` written | key absent and no such folder |

When the destination already exists, nothing is copied but the key is recorded all the same :
that item counts as delivered.

A conversation's date (file time and record) is the delivery time minus one second per place in
the shipped project's `sessions` list, so the first one is the newest. A new `project.json` is
`{ "title": "Exemples", "sessions": [], "animations": [], "pages": [], "plans": [] }` ; then the
ids and names delivered in this run are added when not listed yet.
