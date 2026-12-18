> Français : [files-roots.fr.md](files-roots.fr.md)

# `test/files/files-roots.test.mjs`

Fichiers' two roots, « Mes fichiers » and « Claude ». Chapter : [README.md](README.md)

## `test/files/files-roots.test.mjs`

In-process server : `server/server.mjs` with `createFiles({ work, claude })` on a temporary `work/`
and a temporary Claude home holding `CLAUDE.md`, `settings.json`, `memory/` and a link back to `work/`.

### `roots : /work by default, Claude's home with root=claude ; deletable only for its memory files ; an unknown root is refused`

The « Claude » root must show Claude's home without opening a way between the two folders, and
offer « Supprimer » only on memory files.

<details><summary>Checks, data, limits</summary>

- **Checks** — the default root is `work` and lists exactly `animations` ; `root=claude` lists
  `CLAUDE.md`, `memory`, `projects`, `settings.json`, all `deletable: false`, and not the link
  `lien-vers-work` ; every entry of `memory/` is deletable ; roots `constructor`, `__proto__`,
  `home`, `..` → 400 ; `../claude` from work, `../work` from claude and the link → 403.
- **Data** — `memory/couleurs.md` (`vert sapin`), `projects/-work/s1.jsonl`, the link
  `lien-vers-work` to `work/animations`.
- **Limits** — `root=work` is never sent explicitly, only the default.
</details>

### `Claude's home : read, the editor writes (with its conflict check), raw download`

Editing your `CLAUDE.md` in Fichiers must save in Claude's home, and refuse a save over a version
changed since you opened it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the text route gives `# Mes consignes\n` ; a PUT with its mtime → 200 and the file
  becomes `# Mes consignes\n- Toujours en français.\n`, no `CLAUDE.md` in `work/` ; a second PUT
  with the same old mtime → 409 ; raw `memory/couleurs.md` → 200, `vert sapin\n`.
- **Data** — the Claude home of the fixture.
- **Limits** — the 409's body is not checked here (the editor's test does it) ; no forced save in
  Claude's home.
</details>

### `Claude's home : a memory file is deleted ; anything else, and any upload, is refused`

You may clean Claude's memory, but deleting its guide, settings or conversations, or sending files
into its home, must stay impossible.

<details><summary>Checks, data, limits</summary>

- **Checks** — DELETE of `CLAUDE.md`, `settings.json`, `memory`, `projects/-work/s1.jsonl`,
  `projects` → 403, each still there, the message matching `/memory/` for `CLAUDE.md` and `memory` and
  `ne s'écrit pas depuis le studio` for the others ; `memory/couleurs.md` → 200
  and gone ; an upload into `memory` → 403, nothing written ; `claudeDeleteRefusal` is `''` for
  `memory/a.md` and not empty for the folders `memory` and `memory/sub`.
- **Data** — the fixture ; upload body `x`.
- **Limits** — a folder inside `memory/` is refused through the helper only, not over HTTP ; the
  messages are matched loosely.
</details>

### `the @ search stays on /work, whatever the root asked`

Typing @ in the chat must offer files of `work/` only — Claude's home is never proposed as an
attachment.

<details><summary>Checks, data, limits</summary>

- **Checks** — `q=CLAUDE&root=claude` → `entries` `[]` (the home's `CLAUDE.md` is not found) ;
  `q=intro&root=claude` → exactly `animations/intro`, `animations/intro/index.html`.
- **Data** — the fixture : `CLAUDE.md` exists only in Claude's home.
- **Limits** — two queries only.
</details>

### `the @ search leaves out the sandbox's stubs at the top of /work, not the same names deeper`

The empty `package.json` and lock files Claude Code's sandbox leaves at the top of `work/` must not
clutter the @ list ; the same names inside an animation still show.

<details><summary>Checks, data, limits</summary>

- **Checks** — with empty `package.json`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`,
  `bunfig.toml` at the top, `q=` gives exactly `animations` ; `q=package` gives exactly
  `animations/intro/package.json`.
- **Data** — the five empty files, written by the test, kept for the rest of the file.
- **Limits** — only empty stubs are tried : whether a non-empty top `package.json` is listed is
  not shown.
</details>
