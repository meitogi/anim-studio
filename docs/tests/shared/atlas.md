> Français : [atlas.fr.md](atlas.fr.md)

# `test/shared/atlas.test.mjs`

The atlas is the map of the studio's features ; its one-file build must show every feature, its pages and nothing of the app. Chapter : [README.md](README.md)

## `test/shared/atlas.test.mjs`

Screen in jsdom and in-process server : the one-file page built by `scripts/atlas.mjs` from `docs/atlas/` and `docs/features/`, opened with its scripts run ; then the atlas server on a free port.

### `the map : every feature of features.json once, in its zone, with its label and icon`

A feature missing from the map, in the wrong zone or without icon would make the atlas lie about the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — the slugs of the `.feat` buttons, sorted, equal those of `features.json` ; each sits in `.zone.<its zone>`, shows its label as text and has an `svg` with a path, circle or rect ; the zone names equal the `zones` of the map, in order ; the count reads `N fonctionnalités · N pages · 0 à écrire` and no button is `todo`.
- **Data** — the real `features.json` and the real atlas files.
- **Limits** — the icon is only checked to hold a shape, not to be the right one ; reduced motion is forced, so the flow animation is not played.

</details>

### `hover shows the short text of the page ; a click opens its three levels`

Hovering must tell what a feature is in a few words, and a click must open its page.

<details><summary>Checks, data, limits</summary>

- **Checks** — hovering `chat` shows `<label> — ` and the first four words of its French page, then leaving shows a text that starts with `Survole` ; opened at `#export`, the page is `export` with the title `Export`, its two level tags are `Comment ça s'imbrique` and `Technique`, and it has at least 6 flow steps ; a click on `version` opens `version` titled `Version et Aide` and marks its button `on`.
- **Data** — the real files ; the first words are read from `docs/features/chat/README.fr.md`.
- **Limits** — only `chat`, `export` and `version` are tried ; the content of the levels is not judged.

</details>

### `a feature without a page shows « à écrire » on the map and on its page`

A feature not yet written up must say so, not show an empty page.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the French page of `version` removed from the files, its button is `todo`, the count reads `N fonctionnalités · N-1 pages · 1 à écrire`, its page text contains `à écrire : sa page manque`, and hovering it shows `Page à écrire. The version shown`.
- **Data** — the real atlas files minus `../features/version/README.fr.md`, opened at `#version`.
- **Limits** — one missing page ; only the French page is removed.

</details>

### `the server : the atlas, the docs, the parser and GSAP ; nothing else of the app`

The atlas server must not give away the app's code or the files outside its folders.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/` answers 302 ; `/docs/atlas/` holds `<script type="module" src="atlas.js">` ; `/docs/atlas/atlas.js`, `/docs/features/features.json`, `/web/messages.js` and `/node_modules/gsap/dist/gsap.min.js` answer 200 ; `/web/app.js`, `/server/server.mjs`, `/docs/../server/server.mjs` and `/docs/%2e%2e/package.json` answer 404.
- **Data** — the atlas server on port 0, redirects not followed.
- **Limits** — a few paths, not a full list of what is refused.

</details>

### `--build --out <dir> writes <dir>/index.html, the one-file page ; --build alone still writes docs/atlas/dist/atlas.html`

A host without GitHub Pages must be able to serve the atlas from a plain folder, and the existing one-file build must not move.

<details><summary>Checks, data, limits</summary>

- **Checks** — the script run with `--build --out <tmp>/site` leaves exactly `index.html` there, equal to the page `page()` builds, holding the label of a feature, with no `src="/` and no `src="atlas.js"` left ; run with `--build` alone, `docs/atlas/dist/atlas.html` holds the same page.
- **Data** — the real atlas files, a temporary folder ; the real `docs/atlas/dist/atlas.html` is rewritten (it is gitignored).
- **Limits** — the page is not opened in a browser here ; the first feature of the map stands for all labels.

</details>

### `the Pages workflow builds the same folder it publishes`

The workflow must run the folder export and publish that folder, with the permissions Pages asks for, or the deploy fails only on GitHub.

<details><summary>Checks, data, limits</summary>

- **Checks** — `.github/workflows/atlas.yml` contains the run line `node scripts/atlas.mjs --build --out _site` and the upload `path: _site` ; the three Pages actions pinned by a 40-character commit with a version comment ; `pages: write` with `id-token: write` ; a `concurrency` group `pages` ; the trigger on `main` for `docs/**` and `scripts/atlas.mjs`, plus `workflow_dispatch`.
- **Data** — the workflow file, read as text.
- **Limits** — the YAML is matched by strings, not run ; GitHub is the only judge of the deploy.

</details>
