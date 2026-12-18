> Français : [rail-order.fr.md](rail-order.fr.md)

# `test/projects/rail-order.test.mjs`

A session's place in the rail is the time of its last message, not the file's date.
Chapter : [README.md](README.md)

## `test/projects/rail-order.test.mjs`

Unit, on files : `lastMessageTime` and `railSessions` of `server/sessions.mjs`, `deliverExamples` of `server/examples.mjs`, on temporary folders and the real `template/`.

### `order : by the last message, not the mtime — a session opened (metadata after its last reply, newer mtime) stays in place`

Just opening a session does not throw it to the top of the rail ; only a new message does.

<details><summary>Checks, data, limits</summary>

- **Checks** — `lastMessageTime` of X is `t0 + 1000`, of a metadata-only session and of a missing one `null` ; the rail is `[[Y, t0+6000], [Z, t0+3000], [X, t0+1000]]` ; a user message in X puts it first.
- **Data** — three transcripts written by the test : X with a 100 000-byte attachment line (over 64 KB, so the tail read is used) and metadata whose text holds `"user"`, Y, Z.
- **Limits** — the lines are written in the shape the test assumes for CLI 2.1.337 ; a new CLI layout is not seen.
</details>

### `order : a fresh install shows the shipped examples in their order (V1 on top) ; opening one moves nothing, a message does`

A new user sees the examples in the order they were meant to be read.

<details><summary>Checks, data, limits</summary>

- **Checks** — after `deliverExamples`, the rail is the `sessions` order of `template/examples/projects/exemples/project.json` ; opening the fifth changes nothing ; a message moves it first.
- **Data** — the repo's `template/` ; `delivered.json` of the temporary work.
- **Limits** — the order comes from the template, not written out ; needs five shipped sessions at least.
</details>
