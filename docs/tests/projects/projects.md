> Français : [projects.fr.md](projects.fr.md)

# `test/projects/projects.test.mjs`

The projects on disk : the files written, the moves, the tags, the delete refusal, what a turn records.
Chapter : [README.md](README.md)

## `test/projects/projects.test.mjs`

In-process : the real `server/server.mjs` on a free port, driven by HTTP, with `server/projects.mjs` on a temporary `work/` ; `slugify` alone, in Node.

### `slugify : lower case, accents dropped, dashes, 60 characters, « projet » when empty`

Any title the person types gives a folder name that is safe and readable.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Nitrites (YouTube) » → `nitrites-youtube` ; « Ultra-transformés : épisode 2 » → `ultra-transformes-episode-2` ; `???` → `projet` ; 80 letters → 60 ; 59 letters + « b » → the 59 letters.
- **Data** — inline strings.
- **Limits** — no non-Latin script.
</details>

### `projects : create writes project.json and the CLAUDE.md template ; a taken name gets -2`

A new project lands on disk complete, and never overwrites another one with the same name.

<details><summary>Checks, data, limits</summary>

- **Checks** — `POST /api/projects` « Nitrites (YouTube) » : 201, `nom` `nitrites-youtube`, `project.json` `{ title, sessions: [], animations: [], pages: [], plans: [] }`, `CLAUDE.md` the template ; a second one gets `nitrites-youtube-2` ; the folder holds exactly those two files ; a blank title 400 ; no or a foreign Origin 403.
- **Data** — a temporary `work/` ; requests from `http://localhost:<port>`.
- **Limits** — no failing write is tried.
</details>

### `projects : rename changes the title only ; a bad name is refused`

Renaming a project never moves its folder, so nothing that points at it breaks.

<details><summary>Checks, data, limits</summary>

- **Checks** — `PATCH` gives 200 and the new title, the folder still there ; an unknown project 404 ; `..%2Fx` and `Maj` 400.
- **Data** — a project « Shrinkflation ».
- **Limits** — that the folder name is unchanged is read as « still exists ».
</details>

### `projects : a session moved into a project leaves its former one ; DELETE puts it back « Sans projet »`

A session belongs to one project at most, so it never shows twice in the rail.

<details><summary>Checks, data, limits</summary>

- **Checks** — PUT into alpha : `[S1]`, again no duplicate ; into beta : alpha `[]`, beta `[S1]`, `projectOf` `beta` ; DELETE : `null` ; the move hook saw `[[S1,'alpha'], [S1,'beta'], [S1,null]]` ; a bad id or path 400.
- **Data** — one session id.
- **Limits** — the 400 cases do not check the files are unchanged.
</details>

### `projects : a session in two project.json belongs to the first by name ; the next write fixes the other file`

A `project.json` edited by hand into a contradiction is read consistently and repaired at the next write.

<details><summary>Checks, data, limits</summary>

- **Checks** — `zz-a` `[S2]` and `zz-b` `[S2, S1]` read as zz-a `[S2]`, zz-b `[S1]` ; after renaming zz-a, zz-b's file holds `[S1]`.
- **Data** — two hand-written `project.json`.
- **Limits** — « first by name » is the folder order the code reads.
</details>

### `projects : tags — animations, pages and plans, no duplicate, an item in several projects`

An animation, page or plan can be filed in several projects without being copied.

<details><summary>Checks, data, limits</summary>

- **Checks** — `tags/project.json` is `{ title: 'Tags', sessions: [], animations: ['nitrites-titre'], pages: ['outil'], plans: ['nitrites'] }` ; the same animation in `tags-2` ; removing it from one leaves the other ; `animations/..` 400.
- **Data** — inline names.
- **Limits** — removal and the bad name are tried on animations only.
</details>

### `projects : a turn's « Animation prête » / « Page prête » / « Plan prêt » lines are recorded in the project`

What Claude announces as ready is filed in the project, and an example inside a code block is not.

<details><summary>Checks, data, limits</summary>

- **Checks** — `resultsIn` gives `{ animations: ['nitrites-titre'], pages: ['outil'], plans: ['nitrites'] }`, the fenced line ignored, `**Page prête**` read ; two turns add `b` after `nitrites-titre` ; an unknown project gets no folder.
- **Data** — a reply with the three lines and a fenced « Animation prête ».
- **Limits** — the bold form is tried for « Page » only.
</details>

### `projects : delete refused (409, in French, saying what is inside) unless only project.json + an unwritten CLAUDE.md`

Deleting a project never erases the person's rules or files : it says what is inside and asks them to empty it.

<details><summary>Checks, data, limits</summary>

- **Checks** — with a written `CLAUDE.md` and `sources/` : 409, « Le dossier projects/gamma/ contient un CLAUDE.md écrit, le dossier sources/. Vide-le d'abord (dans Fichiers, ou demande à Claude), ou garde le projet : rien n'est effacé sans toi. », the file kept ; emptied : 200, the folder gone, its session back to no project ; a fresh project 200 ; again 404.
- **Data** — project `gamma` with one session.
- **Limits** — « unwritten » is tried with the template and a blank file ; `sources/` is the only extra entry.
</details>
