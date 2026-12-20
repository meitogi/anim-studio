> Français : [chat-projects.fr.md](chat-projects.fr.md)

# `test/projects/chat-projects.test.mjs`

A session started in a project runs with that project's folder and `CLAUDE.md`, and records what it made there.
Chapter : [README.md](README.md)

## `test/projects/chat-projects.test.mjs`

In-process : the chat of `server/chat.mjs` with the real `server/projects.mjs` on a temporary `work/`, the SDK's query replaced by a scripted stand-in (no HTTP). The three tests share one chat and run in order.

### `chat : a session started in a project loads its CLAUDE.md, is recorded at init, tags what it made`

Claude follows the project's own rules, and what it makes shows up in that project without the person filing it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the state names project `nitrites` ; the query gets `additionalDirectories` `[<work>/projects/nitrites]`, the project `CLAUDE.md` variable `'1'`, the token `fake-token`, `settingSources` `['user', 'project', 'local']`, `cwd` the work folder ; `nitrites/project.json` holds `sessions` `[SID]`, `animations` `['nitrites-titre']`, `plans` `['nitrites']` ; the other project stays empty.
- **Data** — a scripted reply with `Animation prête : [Titre](/animations/nitrites-titre/)` and `Plan prêt : [Plan](/videos/nitrites/PLAN.md)` ; projects `nitrites` and `autre`.
- **Limits** — the options are read, Claude Code is never started ; no « Page prête » line ; the test waits for two `projects` messages, a count the code sets.
</details>

### `chat : resume finds the session's project and starts the same way ; a session in no project gets neither`

Reopening a session days later still gives Claude the project's rules, and a session outside projects gets none.

<details><summary>Checks, data, limits</summary>

- **Checks** — resuming SID runs with `resume` SID, the nitrites folder, project `nitrites` ; resuming an unfiled session gets no folder, no variable, project `null` ; a new session outside projects the same ; a new session with project `'../etc'` gets `null`.
- **Data** — SID filed in `nitrites` by the test itself (`projects.add`) ; another id in no `project.json`.
- **Limits** — runs alone as well as in the file (filing SID is its own first step) ; `'../etc'` is the only bad name tried.
</details>

### `chat : moving the open session to another project restarts claude with that project's CLAUDE.md`

A session moved to another project switches to that project's rules at the next message, not at some later restart.

<details><summary>Checks, data, limits</summary>

- **Checks** — after resuming SID, `projects.add('autre', 'sessions', SID)` closes the running query and the state names `autre` ; the next message starts a query with `resume` SID and `[<work>/projects/autre]` ; `nitrites` sessions `[]`, `autre` sessions `[SID]`.
- **Data** — the same chat as the previous tests.
- **Limits** — the move is a direct call, not the `PUT` route.
</details>
