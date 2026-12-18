> Français : [page-guard.fr.md](page-guard.fr.md)

# `test/pages/page-guard.test.mjs`

What the studio server refuses to a page's call. Chapter : [README.md](README.md)

## `test/pages/page-guard.test.mjs`

Unit and in-process server : the pure functions of `server/page-guard.mjs`, then the real
`server/server.mjs` with `server/files.mjs` on a temporary `work/`, a page's call being a request
carrying `x-anim-page: outil`.

### `page-guard : every path the Dockerfile's managed settings deny is protected for pages ; memory/ stays open to Claude`

What Claude Code is forbidden to edit must also be forbidden to a page, or a page would be a way
around Claude's rules.

<details><summary>Checks, data, limits</summary>

- **Checks** — the managed settings in the `Dockerfile` are found ; each deny is `Edit(//path)` ;
  each path (a glob turned into one concrete name) is `isProtected` ; none is under
  `/home/node/.claude/memory` nor a blanket `/home/node/.claude/**` ; `CLAUDE.md`, `settings.json`, `.claude.json`, `skills/**`,
  `projects/**` of Claude's home are among them ; `PROTECTED` is no longer than the denies. The
  narrower list `RUNS_CODE` (what the studio refuses to everyone) : each entry is denied by the image
  too, except seven the studio adds itself (`/work/.claude/` `commands`, `hooks`, `plugins`, `rules`,
  `output-styles`, `workflows`, and `/work/.git`), which must all be in the list ; each of the others,
  made concrete, is `isProtected`. `runsCode` is false for the `CLAUDE.md` of `/work/.claude` and of
  Claude's home, Claude's `memory/a.md`, a skill's `SKILL.md` and a `params.json`, and true for
  `/work/.claude/settings.json`, `/work/.mcp.json` and Claude's `settings.local.json`.
- **Data** — the repository's `Dockerfile`, read at test time ; the list of the seven studio-only
  paths, written in the test.
- **Limits** — the glob is made concrete crudely (first `/**`, first `*`) ; only deny → protected
  is checked, not the other way ; the seven studio-only paths are not compared to the image, and
  not run through `isProtected`.
</details>

### `page-guard : a page reads Claude's home, never writes it`

A page must not be able to change Claude's memory or your personal `CLAUDE.md`.

<details><summary>Checks, data, limits</summary>

- **Checks** — from a page, PUT on the text route, DELETE and upload in Claude's `memory/` each give
  403 with a message holding `dossier de Claude`.
- **Data** — the page header.
- **Limits** — this server is built with no Claude home at all, so the refusal could come from the
  missing folder as well as from the guard : only the message tells them apart.
</details>

### `page-guard : the matcher — the files, their folders, case and Windows spellings ; nothing beside them`

The rule must catch every spelling of a protected file, and nothing that only looks like one.

<details><summary>Checks, data, limits</summary>

- **Checks** — protected : `/work/.claude/settings.json`, `settings.local.json`, `agents/x.md`,
  `agents`, `/work/.mcp.json`, Claude's `.credentials.json`, `/work/.claude`, `/work`, `/`,
  `.CLAUDE/Settings.JSON`, a trailing dot, a trailing space, `:$DATA`, `.Mcp.Json` ; not protected :
  a skill's `SKILL.md`, `.claude/settings`, `notes/settings.json`, a `params.json`, `mcp.json`,
  `/home/node/other`.
- **Data** — path strings.
- **Limits** — the matcher alone : no file system, no link (the next tests do).
</details>

### `page-guard : a write of the settings is refused to a page, and to the person too`

Nobody may rewrite Claude's settings through the studio : what `claude` runs must not come from a
request that anything on the container could forge, yours or a page's.

<details><summary>Checks, data, limits</summary>

- **Checks** — from a page, an upload over `.claude/settings.json` → 403, `règle ce que Claude a le
  droit de faire`, file still `{}` ; the same request without the page header → 403 too, error
  `protected`, file still `{}` ; an upload of `.claude/CLAUDE.md` without the page header → 201.
- **Data** — `work/.claude/settings.json` holding `{}`.
- **Limits** — the upload route only ; the person's `CLAUDE.md` is only checked by its status, not
  its content.
</details>

### `page-guard : path spellings — ./, %2e, double slash, case, trailing dot, a link, a folder — refused`

A page must not reach Claude's settings by writing the path in a way the rule did not foresee.

<details><summary>Checks, data, limits</summary>

- **Checks** — 13 requests from a page (uploads into `.claude%2F.`, `%2eclaude`, `.claude%2F%2F`,
  `notes%2F..%2F.claude`, `.CLAUDE`, a trailing dot, a link to `.claude`, `.claude/agents`, a
  `.mcp.json`, three DELETEs and a PUT on the list route) each give 403 `page-refused` ; no
  `settings.local.json`, `pirate.md` or `.mcp.json` appeared.
- **Data** — `work/notes/raccourci`, a link to `work/.claude`.
- **Limits** — the PUT on `/api/files` hits a route that takes no write ; the files' absence shows
  nothing was written, not that the guard was the reason.
</details>

### `page-guard : the token route is refused to a page, both methods`

A page must never read or replace your Claude token.

<details><summary>Checks, data, limits</summary>

- **Checks** — from a page, GET and POST `/api/token` → 403 ; from the person, GET → 200.
- **Data** — a token store stub with no token.
- **Limits** — the 200's body is not read.
</details>

### `page-guard : what the person may do stays open to a page — reads, uploads, params, deletes elsewhere`

The guard must not break pages : reading, uploading, saving Réglages and exporting stay open.

<details><summary>Checks, data, limits</summary>

- **Checks** — from a page : listing `.claude` → 200, an upload into `uploads` → 201, into
  `.claude/skills` → 201 ; `pageRefusal` is `''` for a params PUT and an export POST, a refusal for
  another animation route ; deleting `uploads/a.txt` → 200, gone.
- **Data** — `pageRefusal` called with request-like objects.
- **Limits** — params and exports go through the function only, not a request ; a page writing a
  skill is pinned as allowed.
</details>
