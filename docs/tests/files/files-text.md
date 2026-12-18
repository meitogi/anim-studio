> Français : [files-text.fr.md](files-text.fr.md)

# `test/files/files-text.test.mjs`

The editor's routes : read a text file, save it. Chapter : [README.md](README.md)

## `test/files/files-text.test.mjs`

In-process server : `server/server.mjs` with `server/files.mjs`, `GET` and `PUT /api/files/text` on
a temporary `work/` holding `CLAUDE.md`, a project's `CLAUDE.md`, `.claude/settings.json`, an
image and a link to a file outside.

### `text : GET gives the text and the mtime ; not a text file, too big, outside /work refused`

The editor must open text files only, of a reasonable size, and never one a link leads to outside
`work/`.

<details><summary>Checks, data, limits</summary>

- **Checks** — `projects/nitrites/CLAUDE.md` → 200, text `# Nitrites\n`, its path, a numeric mtime ;
  `image.png` → 415 ; `lien.md` (link out) → 403 ; `../dehors.md` → 403 ; a file of 1 MiB + 1 byte
  → 413.
- **Data** — `dehors.md` (`secret`) outside `work/` ; `gros.txt` written by the test.
- **Limits** — the size limit is tried just above it, not exactly at 1 MiB ; the 403 body is not
  searched for `secret`.
</details>

### `text : PUT with the opening mtime saves (temp + rename) ; a file changed since is a 409 with its mtime ; force overwrites`

When Claude changed a file while you were editing it, « Enregistrer » must warn instead of erasing
Claude's change.

<details><summary>Checks, data, limits</summary>

- **Checks** — PUT with the opening mtime → 200, file `# Guide\nligne ajoutée\n`, `size` its byte
  length, no `.edit-` file left ; after an outside write, the old mtime → 409, `error: 'conflict'`,
  message `Modifié ailleurs depuis l'ouverture.`, a new mtime, file still `écrit par Claude\n` ; no
  mtime → 409 ; `force=1` → 200, file `mon texte\n`.
- **Data** — `work/CLAUDE.md` ; the outside write is the test's own, its mtime pushed 5 s ahead.
- **Limits** — temp + rename is seen only through the absence of a `.edit-` file after a success.
</details>

### `text : PUT creates a new file in an existing folder ; refuses other types, folders out of /work and a person without Origin`

The editor may create a note in a folder, but never write an image, outside `work/`, through a link
or from another website.

<details><summary>Checks, data, limits</summary>

- **Checks** — `projects/nitrites/notes.md` → 200, `nouveau\n` ; `absent/notes.md` → 404 ;
  `image.png` → 415, `../dehors.md` and `lien.md` → 403 even with `force=1`, `dehors.md` still
  `secret` ; a foreign Origin → 403 ; a stale `mtime=1` on the new file → 409.
- **Data** — the fixture.
- **Limits** — the name says « without Origin » but the test sends a foreign Origin : a missing
  one is not tried here.
</details>

### `page-guard : a page may use the text route and the projects routes, never on Claude's protected files`

A page Claude made may edit a project's notes and manage projects, but must never rewrite Claude's
settings.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `x-anim-page: outil` : PUT `.claude/settings.json` → 403, `page-refused`, file
  still `{}` ; PUT `projects/nitrites/CLAUDE.md` → 200 ; create, rename, move a session, tag and
  untag an animation in a project → under 300 ; POST on a project → `page-refused` ; DELETE the
  project → 200.
- **Data** — the page header ; the session id `11111111-1111-4111-8111-111111111111`.
- **Limits** — the projects routes are checked by status only ; the person's confirmation before a
  delete belongs to the bridge, not tried here.
</details>
