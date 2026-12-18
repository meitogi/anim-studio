> Français : [README.fr.md](README.fr.md)

# Fichiers (`files`)

![Fichiers and the chat's « Joindre » call the files server, which reads and writes in work/ and in Claude's home claude/ without ever leaving them, and sends a file or a folder as a .zip to the Downloads folder](schema.png)

Fichiers browses two folders : « Mes fichiers » (`work/`) and « Claude » (Claude's home, with
your `CLAUDE.md` and its memory). Click a file to see it, edit a text file, send files into the
open folder, download a file or a whole folder as `.zip`, delete what may be deleted.

## How it fits

The picture is not one sequence : each arrow is an action of its own.

- **Browse** — the page lists a folder, folders first ; hidden files and, at the top of `work/`, the
  names of the sandbox's stub files (`package.json`, the lockfiles, `node_modules`) are hidden until « Afficher les fichiers cachés ». In
  « Claude », `CLAUDE.md` (« tes consignes ») and `memory` (« sa mémoire ») come first, the rest
  folded in « Fichiers techniques de Claude ».
- **See, edit** — a click shows an image, a video or a text ; `.md`, `.txt`, `.json`, `.csv`,
  `.js`, `.css`, `.html`, `.yaml`, `.yml` up to 1 MiB open in the editor. « Enregistrer » (or Ctrl+S)
  saves only if nobody changed the file since : else « Recharger » or « Écraser ». Under some
  files a line says when Claude reads them. Some files are read-only here, whoever asks : what decides
  what `claude` runs — its settings, agents, MCP servers, commands, hooks and plugins in
  `work/.claude/`, plus `work/.git/` — and, in Claude's home, everything but your `CLAUDE.md` and
  its memory. They run with the token in reach, so no request of the studio writes them ; they are
  edited in the `work/` and `claude/` folders on the PC. The Skills tab's files stay writable.
- **Send** — « Envoyer des fichiers », or files dropped on the tab, go into the open folder of
  `work/` ; a name already there asks before replacing. The chat's « Joindre » sends to
  `work/uploads/` and never replaces. Claude's home takes no file ; 4 GiB a file at most.
- **Download** — « Télécharger » on a file ; « Tout télécharger (.zip) » or « Télécharger ce
  dossier (.zip) » streams the folder of `work/` as a zip, after checking it is not too big.
- **Delete** — asks first, cannot be undone. In `work/`, a file may be deleted anywhere, a folder
  only inside `animations`, `uploads`, `exports`, `reference` or `videos` ; `.claude`,
  `node_modules`, any `CLAUDE.md`, and `package*.json` or `anim-runtime.js` at the top never. In Claude's home, only the files of `memory/`.

Each Fichiers tab keeps its own place, which is also the address (`/fichiers/…`, `/editeur/…`,
`?racine=claude`).

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The Fichiers tab | the page | the two roots, the preview, the editor, sending, the zip button |
| The chat's drop | the page | « Joindre » and files dropped on the chat, to `uploads/` |
| The files server | the `app` container | `/api/files…` : list, read, edit, upload, zip, delete, search |

### The data

Nothing of its own : the files are yours, in `work/` and `claude/`. The server writes through a
temporary file renamed, and keeps no state. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/files.mjs` — `createFiles({ work, claude })` and its route table : `list()`, `raw()`
  (ranges, download), `zip()`, `search()` (the chat's `@` list), `upload()`, `freeName()`,
  `remove()`, `deleteRefusal()`, `claudeDeleteRefusal()`, `readText()`, `writeText()` ;
  `resolveInside()` keeps every path in its root.
- `web/files.js` — the tab (`openDir()`, `preview()`, `remove()`, `uploadAll()`), the editor
  (`textEditor()`, `hintFor()`), the chat's drop (`dropInChat()`, `sendFile()`), the path drag
  (`dragsPath()`). `web/files.css` — its look.
- Outside the feature : `deletePath()` and `confirmBox()` in `web/confirm.js`, the address in
  `web/router.js`, the `@` list in `web/mentions.js`, `originAllowed()` in `server/origin.mjs`.

### Formats

- The routes and their answers : [DATA.md](DATA.md).
- Limits : 4 GiB an upload, 1 MiB in the editor, a zip of 65 535 files and 4 GiB at most ; a name
  255 bytes, without `/`, `\` or NUL.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/files/](../../tests/files/README.md)
- `test/files/files.test.mjs` — Origin and Host, `..` and links out, listing, raw and ranges,
  uploads (streamed, 409, `unique`, over 4 GiB), zip, delete rules.
- `test/files/files-roots.test.mjs` — Claude's home : read, edit, `memory/` only deletable, no upload.
- `test/files/files-text.test.mjs` — the editor's read and save, conflicts, `force`.
- `test/files/protected-writes.test.mjs` — every write route refused on the files that decide what
  `claude` runs, link or not, page or person, with the bytes on disk asserted ; the guide, the
  skills and the memory still written.
- `test/files/files-search.test.mjs` — the search ranking, limits, truncation.
- `test/chat/mentions.test.mjs`, `test/projects/projects-dom.test.mjs` — the tab's hidden files,
  the editor's unsaved mark, Ctrl+S, conflicts, closing.
- `test/files/upload-overwrite.test.mjs` — the replace question : a dialog, Annuler sends nothing,
  Remplacer sends with `overwrite`.
- Not tested : the zip over its limits, the chat's drop chips, a dropped folder refused.

### Invariants

- No path leaves its root : `..`, absolute paths and links pointing out are refused ; a file is
  checked again once open.
- A delete removes a link, never what it points to.
- An upload or a save never half-writes : a temporary file, then a rename ; an upload never
  replaces unless asked.
- Every change needs the page's own Origin.

</details>
