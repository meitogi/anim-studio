> Français : [params-api.fr.md](params-api.fr.md)

# `test/preview/params-api.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/params-api.test.mjs`

In-process server : the real page server on a free port, `PUT /api/animations/<name>/params` over HTTP on a temporary `work/` ; the preview server for the read side.

### `params API : saves the values as sent, in params.json only, and replaces them on the next save`

« Enregistrer » in Réglages must write the values as sent, in `params.json` only, and never through a link to another file.

<details><summary>Checks, data, limits</summary>

- **Checks** — 200 and `{ path: 'animations/titre/params.json' }` ; the file holds the values sent ; the folder is `index.html`, `params.json` ; a second save `{ "titre": "Gras" }` replaces it ; with `params.json` a link to `CLAUDE.md`, a save leaves `CLAUDE.md` reading `guide` and `params.json` a plain file.
- **Data** — `{ titre: 'Sel', taille: 120, point: false, couleur: '#ff0000', zero: 0 }` ; a temporary `work/` with `animations/titre/`.
- **Limits** — the folder check compares names, not contents ; a link to a folder or outside `work/` is not tried.
</details>

### `params API : refuses a foreign or missing Origin, other methods, bad names, non-JSON, non-scalars, too large`

This route writes into `/work` ; any other page, path or body shape must be refused before a byte is written.

<details><summary>Checks, data, limits</summary>

- **Checks** — preview origin, no Origin, foreign host → 403 ; GET, POST → 405 ; `..`, `%2e%2e`, an encoded `/`, a backslash, a broken escape → 400 ; nested path, missing animation, a linked folder → 404 ; `text/plain` → 415 ; broken JSON, an array, an object value, `null` → 400 ; over `MAX_PARAMS` → 413 ; afterwards `work/` lists the same names and the `secret` folder is empty.
- **Data** — `{ "a": 1 }` as the valid body ; `MAX_PARAMS` from `server/params.mjs` ; a `secret` folder and a link `animations/lien` to it.
- **Limits** — « nothing written » compares names only ; the size limit is tried just above it, not at it ; the refusal texts are not read.
</details>

### `preview origin : serves params.json to the animation as it is`

The animation reads its saved Réglages from the preview's address ; the file must come back as written.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GET /animations/titre/params.json` on host `127.0.0.1:26301` → 200, parsed `{ titre: 'Sel' }`.
- **Data** — a `params.json` written by the test, tab-indented.
- **Limits** — compares the parsed JSON, not the bytes ; the file is not the one a save wrote.
</details>
