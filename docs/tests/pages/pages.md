> Français : [pages.fr.md](pages.fr.md)

# `test/pages/pages.test.mjs`

A page served on the preview's address, with its file API. Chapter : [README.md](README.md)

## `test/pages/pages.test.mjs`

In-process servers : `server/server.mjs` and the preview server (`startPreview` of
`server/gallery.mjs`) on a temporary `work/` with `pages/notes/`, links out of the page's folder and
of `work/` ; the last test imports `runtime/pages-runtime.js` with fake browser globals. Every
refusal checks its status and that nothing appeared in `work/`.

### `a page is served on the preview origin, under its CSP : no connection out, no form submission, framed by the page only`

A page Claude made must not send your data to the internet, nor be shown inside another site.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/pages/notes/` → 200 with `<p>notes</p>` ; the CSP holds `connect-src 'self';`,
  `default-src 'self';`, `form-action 'none'`, `frame-ancestors http://127.0.0.1:<port>;` and no
  other host ; three `..` spellings → 404, never the text of `CLAUDE.md`.
- **Data** — `pages/notes/index.html` (title `Mes &amp; notes`), `work/CLAUDE.md` (`guide`).
- **Limits** — the CSP is matched by pieces : `script-src`, `img-src` and the others are not
  asserted ; no fetch is really tried.
</details>

### `file API : writes, reads, lists and deletes inside the page folder, temp file then rename`

A page must be able to keep its own data — a notebook saves its notes — in its folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — PUT `data/notes.json` → 200, `{ path: 'data/notes.json', size }`, the file holds the
  body and `data/` holds nothing else ; GET gives it back as `application/octet-stream` with a
  `sandbox` CSP ; the listing is exactly `dir:data`, `file:index.html` (no links) ; a second PUT
  replaces ; DELETE `data` → 200, gone.
- **Data** — body `{"notes":["a","b"]}` from the page's own origin.
- **Limits** — `size` is compared with the body's length in characters, so a non-ASCII body is
  not covered ; temp then rename is seen only through `data/` holding one file.
</details>

### `file API : refuses climbing, absolute paths, links, another page, cross-origin and too large — and writes nothing`

A page must write only in its own folder : not in another page, not through a link, not from
another site, not a huge file.

<details><summary>Checks, data, limits</summary>

- **Checks** — 27 requests, each with its exact status : 400 for `../` spellings, absolute paths, a
  backslash, page names `..` and `.anim-studio`, the folder itself ; 403 for links, another origin
  (the studio, a site), no Origin, cross-site, a rebinding host, a link out of `work/` ; 404 for a
  page that is a link or does not exist ; 413 for a body over `MAX_PAGE_FILE` ; 405 for writing
  `work/` and for POST. No answer holds `guide` or `outside` ; `work/` is unchanged.
- **Data** — links `notes/lien` and `pages/piege` to `work/secret`, `notes/guide.md` to `CLAUDE.md`,
  `work/dehors` to a folder outside.
- **Limits** — « too large » declares the length but sends one byte ; « nothing written » is a
  listing of `work/` and two files.
</details>

### `file API : reads all of /work, read-only (a file, a folder listing)`

A page may read your work — a checker reads the animations — but the previous test shows it cannot
write there.

<details><summary>Checks, data, limits</summary>

- **Checks** — `work/CLAUDE.md` → 200, `guide` ; the `work/` listing holds `CLAUDE.md` and `pages`,
  not the link `dehors`.
- **Data** — the fixture.
- **Limits** — one file and the top listing.
</details>

### `GET /api/pages : name, title from <title>, date ; newest first ; Origin-checked`

The Pages list must show each page by its title, the latest first, and only to the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — from the studio's origin, exactly `[notes, Mes & notes]`, `[autre, autre]`, `notes`
  newer ; from the preview's origin → 403 ; POST → 405.
- **Data** — `pages/autre/` with no `<title>` and an old date ; `WORK_DIR` set by the file.
- **Limits** — `WORK_DIR` stays set for the rest of the file ; one entity decoded (`&amp;`).
</details>

### `pages-runtime.js against the real preview server : own folder read/write/list/delete, /work read, the two studio messages, the studio calls`

The small library a page uses must work against the real server, and its calls to the studio must
settle only on the studio's answer.

<details><summary>Checks, data, limits</summary>

- **Checks** — `pageName` is `notes` ; `sous dossier/état.json` and `brut.txt` round-trip, listed,
  deleted ; `readWork('CLAUDE.md')` is `guide` ; `../autre/x.txt` and `../etc/passwd` reject with a
  4xx ; `openAnimation` and `insertInPrompt` post exactly their message to the studio's origin ;
  calls carry ids 1, 2, 3 ; only a reply from the studio's origin and window settles a call ;
  `writeWork` rejects with `La personne a annulé` ; outside the studio, `listPages` rejects with
  `pas ouverte dans anim-studio`.
- **Data** — `location`, `parent`, `fetch` and `addEventListener` stubbed on `globalThis`.
- **Limits** — the studio's origin is assumed to be the preview's port minus 1 ; the studio side
  (`page-bridge.js`) is faked here and tested in its own file.
</details>
