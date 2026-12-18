> Français : [README.fr.md](README.fr.md)

# Sessions and projects (`projects`)

![The rail asks the projects server to create, move, rename or delete, which writes work/projects/<nom>/ ; it asks the sessions server to list and delete, which reads and deletes the transcripts in claude/projects/-work/ ; a session of a project reads that project's CLAUDE.md at each start, and its « Animation prête » lines are recorded in the project](schema.png)

The rail on the left lists your sessions, newest first, grouped by project. A project is a group
of sessions with its own `CLAUDE.md` : Claude reads it in every session of that project. Sessions
move from one project to another, and projects are renamed or deleted, from the rail's menus.

## How it fits

The picture is not one sequence : each arrow is an action of its own.

- **Create** — « + Nouveau projet » asks for a title ; the server makes the folder
  `work/projects/<nom>/` (the title without accents, `-2` when taken), its `project.json` and a
  `CLAUDE.md` to fill. « Renommer… » changes the title only, never the folder.
- **Move** — the « ⋯ » of a session, « Déplacer vers… » : a session belongs to one project at
  most, or to « Sans projet ». A session moved while Claude works there restarts after its turn,
  else at once, so that it reads the new `CLAUDE.md`.
- **Start** — « + » on a project opens a new session in it ; Claude Code then also reads
  `projects/<nom>/CLAUDE.md`, besides the studio's guide and your own `CLAUDE.md`.
- **Record** — at the end of each turn, the « Animation prête », « Page prête » and « Plan prêt »
  lines of the reply add those names to the project. The Galerie, Pages and Vidéos then offer
  « Uniquement du projet en cours ».
- **Delete** — « Supprimer… » on a session erases its transcript and its files in Claude's home,
  for good ; the animations, pages and plans stay. A project is deleted only when its folder holds
  nothing else than `project.json` and an untouched (or empty) `CLAUDE.md` ; its sessions go to « Sans
  projet », or are deleted too when the box is ticked. A session where Claude works is never deleted.
- **Select** — « Sélectionner » ticks several sessions to delete them at once.

A running session shows « en cours » and its time ; one waiting for an answer « attend ta réponse ».

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The rail | the page | groups, menus, dialogs, selection, the project band above the chat, the « Uniquement du projet en cours » boxes |
| The projects server | the `app` container | the `/api/projects` routes, one owner per session, writes one at a time |
| The sessions server | the `app` container | the rail's list from the transcripts, session deletion |
| The chat server | the `app` container | starts a project's session with its `CLAUDE.md`, records its results |

### The data

A project is its folder : `project.json` (title, sessions, animations, pages, plans) and
`CLAUDE.md`. The sessions themselves are Claude Code's transcripts. The folded groups and the
filter boxes are remembered by the browser. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/projects.mjs` — `createProjects()` : `list()`, `create()`, `renameTitle()`, `add()`
  (moves a session : takes it out of every other project in the same write), `drop()`,
  `record()` (reads the reply's lines with `parseMessage()`), `remove()`, `deleteRefusal()`,
  `dedupe()` ; `save()` writes a temporary file then renames it.
- `server/sessions.mjs` — `railSessions()` (sorted by the last message, read from the
  transcript's last 64 KB), `lastMessageTime()`, deletion `plan()` / `remove()` (refuses a link,
  a missing transcript, a running session).
- `web/projects.js` — `drawRail()`, `sessionMenu()`, `moveSession()`, `createProject()`,
  `renameProject()`, `deleteProject()`, `deleteSelected()`, `applyFilters()`, `tagMenu()` (the
  Galerie card's « Ajouter à » / « Retirer de »). `web/projects.css` — its look.
- Outside the feature : `start()` and `sessionMoved()` in `server/chat.mjs` (the project's
  `CLAUDE.md` through `additionalDirectories`), `newSession()` / `resumeSession()` in `web/app.js`,
  `confirmBox()` in `web/confirm.js`, the editor opened by `anim:edit` in `web/files.js`.

### Formats

- `project.json`, the HTTP routes and their refusals : [DATA.md](DATA.md).
- A folder name : `^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$` ; a title : 1 to 120 characters.
- At most 500 sessions per deletion.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/projects/](../../tests/projects/README.md)
- `test/projects/projects.test.mjs` — create, `-2`, rename, move, one owner, tags, recorded
  lines, delete refused with its message.
- `test/projects/projects-dom.test.mjs` — the rail, folding, menus, band, filters, search,
  selection, delete dialogs.
- `test/projects/sessions.test.mjs` — session deletion : only its files, links, running, a
  project deleted with its sessions, a page refused.
- `test/projects/chat-projects.test.mjs` — a project's session gets its `CLAUDE.md`, resume,
  move restarts.
- `test/projects/rail.test.mjs`, `rail-order.test.mjs` — the marks, the order by last message.
- Not tested : the old `CLAUDE.md` template accepted as untouched, a `project.json` that is not
  JSON, « Trop de projets portent ce titre. », the real Claude Code reading the project's `CLAUDE.md`.

### Invariants

- A session belongs to one project at most ; when two `project.json` name it, the first wins.
- Writes to `project.json` go one at a time, by a temporary file renamed.
- A project's folder holding your own files is never deleted : the server says what is there.
- A session where Claude works is never deleted ; a deletion cannot be undone.
- A page cannot delete sessions.

</details>
