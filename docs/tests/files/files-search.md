> Français : [files-search.fr.md](files-search.fr.md)

# `test/files/files-search.test.mjs`

The search behind the chat's @ list. Chapter : [README.md](README.md)

## `test/files/files-search.test.mjs`

In-process server : `server/server.mjs` with `server/files.mjs`, `GET /api/files/search` on a
temporary `work/` with dated folders, an accented file name, dot entries, `node_modules`, a link out
and a link inside.

### `files search : refuses a foreign Origin, and a GET without the same-origin mark`

Another website must not be able to probe the names of your files through the search.

<details><summary>Checks, data, limits</summary>

- **Checks** — `q=nitr` with `origin: http://evil.example` → 403 ; with no same-origin mark → 403 ;
  with the mark → 200.
- **Data** — the fixture ; one connection per request.
- **Limits** — a foreign Host is not tried on this route (the list route's test does it).
</details>

### `files search : « nitr » : names holding it first, then paths holding it, each most recent first`

The file you mean should come first in the @ list : its name matches before a parent folder does,
and recent work before old.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first three are exactly `pages/réglages-nitro`, `animations/nitrites-s01-titre`,
  `Énergie Nitrée.md`, then exactly the two `index.html` and the `meta.json` under them ; the folder
  entry has kind `dir`, size `null`, mtime `1000000` ; the file entry kind `file`, size 1 ;
  `truncated` false.
- **Data** — folder and file times set with `utimesSync` (1000 s, 4000 s…).
- **Limits** — the order rests on the times the fixture sets ; one folder's mtime is checked.
</details>

### `files search : case- and accent-insensitive, segments in order`

Typing without capitals or accents, or a few letters of each folder, must still find the file.

<details><summary>Checks, data, limits</summary>

- **Checks** — `ENERGIE` → `Énergie Nitrée.md` ; `reglages` → the folder and its `index.html` ;
  `anim/nitr/meta` → `animations/nitrites-s01-titre/meta.json` ; `meta/anim` → `[]`.
- **Data** — the fixture.
- **Limits** — the query never holds an accent, so folding on the query side is not tried.
</details>

### `files search : dot entries, node_modules and symlinks out of /work are never offered ; a link inside is`

The @ list must not offer hidden files, installed packages or anything a link leads to outside
`work/`.

<details><summary>Checks, data, limits</summary>

- **Checks** — the 50 results of `nitr` hold none of `node_modules`, `.claude`, `.nitro`, `evil`,
  `secret` ; `lien` gives exactly `lien-titre`, `lien-titre/index.html`.
- **Data** — `.nitro-hidden.txt`, `node_modules/nitro`, `.claude/nitro`, the link `evil` to a folder
  holding `nitrate-secret.txt`, the link `lien-titre` inside.
- **Limits** — the negative check holds only for what `nitr` would match ; `evil/` is queried in
  the next test.
</details>

### `files search : « dir/ » lists that folder, most recent first ; « » lists /work`

Typing a folder name and a slash must list that folder, and an escape or a link out must be refused.

<details><summary>Checks, data, limits</summary>

- **Checks** — `animations/` → exactly `nitrites-s01-titre` then `ecran-titre` ; the folder with a
  slash → its `index.html`, `meta.json` ; `''` holds `animations`, `pages`, `Énergie Nitrée.md` and
  not `node_modules`, `.claude`, `evil` ; `../` → 403, `evil/` → 403, `nope/` → 404, a file with a
  slash → 400.
- **Data** — the fixture.
- **Limits** — the top list is not pinned exactly.
</details>

### `files search : limit : 12 by default, 50 at most`

The @ list must stay short, and a page asking for more must not get the whole tree.

<details><summary>Checks, data, limits</summary>

- **Checks** — 60 files `clip-0.txt`…`clip-59.txt` : `q=clip` → 12 ; `limit=3` → 3 ; `limit=500` → 50.
- **Data** — `work/many/`, written then removed by the test.
- **Limits** — 0 or a negative limit is not sent.
</details>

### `files search : stops after SEARCH_VISIT_MAX entries and says so`

A huge `work/` must not freeze the server on each key typed ; the list says it stopped early.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `SEARCH_VISIT_MAX + 1` files, a query matching nothing → 200, `truncated` true,
  `entries` `[]` ; once they are removed, `truncated` false.
- **Data** — `work/bulk/`, removed even when the test fails ; `SEARCH_VISIT_MAX` from
  `server/files.mjs`.
- **Limits** — the limit's value is not asserted ; matches found before the cut are not checked.
</details>

### `files search : a folder ranks before a newer file sharing its name (an animation before its export)`

Typing an animation's name must offer the animation before the video exported from it.

<details><summary>Checks, data, limits</summary>

- **Checks** — for `nitrites-s01`, `animations/nitrites-s01-titre` comes before
  `exports/nitrites-s01-titre.webm`, though the export is newer.
- **Data** — `exports/` and the `.webm` at mtime 2000000000, removed in `finally`.
- **Limits** — only the order of these two entries is asserted.
</details>
