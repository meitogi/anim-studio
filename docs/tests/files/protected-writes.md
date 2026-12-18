> Français : [protected-writes.fr.md](protected-writes.fr.md)

# `test/files/protected-writes.test.mjs`

The files that decide what `claude` runs, which the studio never writes. Chapter : [README.md](README.md)

## `test/files/protected-writes.test.mjs`

In-process server : `server/server.mjs` with `createFiles` and `createSkills` on a temporary `work/`
(settings, agents, `.mcp.json`, a skill, `.git`, a link `raccourci` to `.claude`) and a temporary
Claude home. Every request is sent without the page header. Each case reads the bytes back from
disk, and a helper looks for the payload `MARKER-PROTECTED-WRITE` in every file of the tree.

### `the editor refuses to write the settings, the agents and the MCP servers of /work, link or not`

A settings file that `claude` loads can run a command outside its sandbox, so the editor must not be
a way to write one.

<details><summary>Checks, data, limits</summary>

- **Checks** — a save (`PUT`, `force=1`) of `.claude/settings.json`, `settings.local.json`,
  `agents/revue.md`, `.mcp.json` and `raccourci/settings.json` (through the link) → 403, error
  `protected`, a message matching `ne s'écrit pas depuis le studio` ; the four files keep their old
  content ; no file of `work/` holds the payload ; no `.edit-` temporary file is left in `.claude`.
- **Data** — the fixture ; the payload is a settings file `{"MARKER-PROTECTED-WRITE":1}`.
- **Limits** — the editor's save route only (uploads and deletes are the next tests).

</details>

### `a file the editor does not yet have is refused too : the settings are not created either`

Refusing only the files that exist would leave a new settings file or a new agent to create.

<details><summary>Checks, data, limits</summary>

- **Checks** — a save of `.claude/settings.ci.json` and of `.claude/agents/nouveau.md` → 403 ;
  `agents/` still holds only `revue.md` ; `settings.ci.json` is not in `.claude`.
- **Data** — the fixture ; the payload.
- **Limits** — two names ; no other new file of the protected folders.

</details>

### `the editor refuses the settings of Claude's home (?root=claude), and an upload or a delete there`

Claude's own home is a second place where its settings live ; the same refusal must hold there, for
all three ways of writing.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `root=claude`, on `settings.json` : a save → 403, error `protected` ; an upload
  with `overwrite=1` → 403 ; a delete → 403 ; the file stays `{}` after each ; the payload is in no
  file of the home.
- **Data** — the home's `settings.json` holding `{}`.
- **Limits** — one file ; the other names of the home are the seventh test's.

</details>

### `an upload and a delete of /work are refused on the same files`

The upload and delete routes have their own code, so they must be asked, not assumed.

<details><summary>Checks, data, limits</summary>

- **Checks** — an upload over `.claude/settings.json` → 403, error `protected` ; the same through
  the link `raccourci` → 403 ; a delete of `.mcp.json` → 403, error `protected`, file still `{}` ; a
  delete of `agents/revue.md` → 403, file still there with its text ; no file of `work/` holds the
  payload.
- **Data** — the fixture ; the payload.
- **Limits** — a delete refused is checked by the file still being there, not by an absence of
  trace elsewhere.

</details>

### `what the person and the Skills tab own keeps being written and read`

The rule must stay narrow : your guide, the skills and your own files are still yours to write, and
reading the settings stays possible.

<details><summary>Checks, data, limits</summary>

- **Checks** — a save of `.claude/CLAUDE.md`, of `.claude/skills/planifier-video/SKILL.md` and of
  `animations/notes.md` → 200, the first two read back with their new text ; a read of
  `.claude/settings.json` and of Claude's `settings.json` (`root=claude`) → 200, text `{}`.
- **Data** — the fixture ; new texts `# Guide\nune ligne\n`, `# planifier\nétape\n`, `nouveau\n`.
- **Limits** — the content of `animations/notes.md` is not read back.

</details>

### ``the other folders `claude` reads in /work, and /work/.git, are refused the same way``

`claude` also reads commands, hooks and plugins, and runs `git` itself, whose config can name a
program to run.

<details><summary>Checks, data, limits</summary>

- **Checks** — a save of `.claude/commands/x.md`, `.claude/hooks/x.json` and
  `.claude/plugins/x.json` → 403, error `protected` ; `commands/` stays empty ; an upload over
  `.git/config` → 403, the file still `[core]` ; no file of `work/` holds the payload.
- **Data** — the fixture, with an empty `.claude/commands/` and a `.git/config`.
- **Limits** — only `commands/` is checked for being left empty ; `rules/`, `output-styles/` and
  `workflows/` of the same list are not driven here (the page-guard test lists them).

</details>

### `in Claude's home the studio writes the guide and the memory, and nothing else`

In Claude's home, a file the studio has no reason to write is closed by default, even one added by a
later release.

<details><summary>Checks, data, limits</summary>

- **Checks** — a save of `keybindings.json` and of `settings.json` (`root=claude`) → 403, a message
  matching `ne s'écrit pas depuis le studio` ; `keybindings.json` stays `{}` ; a save of `CLAUDE.md`
  and of `memory/couleurs.md` → 200, read back with their new text ; the payload is in no file of the
  home.
- **Data** — the home with `settings.json`, `keybindings.json`, `CLAUDE.md`, `memory/couleurs.md`.
- **Limits** — `keybindings.json` stands for « any other name » ; no new file in `memory/` is tried.

</details>

### `a linked skills/ folder does not turn a Skills tab write into an agent or a settings file`

The Skills tab is allowed to write, so a `skills/` folder replaced by a link must not make it write
somewhere forbidden.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `.claude/skills` replaced by a link to `.claude/agents`, a creation of the skill
  `nouveau` (`POST /api/skills`) → 403 ; `agents/` still holds only `revue.md`, unchanged.
- **Data** — the fixture, `skills/` removed and relinked ; a template folder with an empty `skills/`.
- **Limits** — a link to the agents only ; the check-then-write race — the folder turned into a link
  between the first check and the write — is closed in the code by a second check before each
  rename, and no test covers it.

</details>
