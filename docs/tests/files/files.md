> Français : [files.fr.md](files.fr.md)

# `test/files/files.test.mjs`

The Files routes against the real server on a temporary `work/`. Chapter : [README.md](README.md)

## `test/files/files.test.mjs`

In-process server : `server/server.mjs` with `server/files.mjs`, on a `work/` holding `notes.txt`,
`animations/intro/` and three links, two of them pointing outside, at `outside/` and its `secret.txt` (`SECRET`).

### `files : every route refuses a foreign Origin and a foreign Host`

Another website open in the same browser must not be able to list, read, zip or upload your files.

<details><summary>Checks, data, limits</summary>

- **Checks** — 403 for : the list with `origin: http://evil.example`, raw without the same-origin
  mark, zip from `http://localhost:1`, upload with no Origin and with a foreign one, the list with
  `host: evil.example` ; `x.txt` was not created ; the plain same-origin list is 200.
- **Data** — the fixture above ; the requests are built by hand with `node:http`.
- **Limits** — the foreign Host is tried on the list route only ; delete and the editor routes have
  their own tests.
</details>

### `files : traversal refused — "..", absolute, symlink out of /work`

A crafted path must never read, zip or write a file outside `work/`, through `..`, an absolute
path or a link.

<details><summary>Checks, data, limits</summary>

- **Checks** — for `..`, `../outside`, `animations/../../outside/secret.txt`, `/etc/passwd`,
  `evil`, `evil/secret.txt`, `animations/intro/leak.txt` and `a\..\b`, the list, raw, zip and
  upload routes answer 400 or 403 and no body holds `SECRET` ; upload names `../planted.txt`, `..`,
  `a/b`, `.`, `x\0y` give 400 ; `outside/` still holds only `secret.txt`.
- **Data** — `evil` links to `outside/`, `leak.txt` links to `outside/secret.txt`.
- **Limits** — 400 and 403 are both accepted, so a route switching from one to the other passes ;
  the leak check searches the body text only.
</details>

### `files : listing — dirs first, symlinks out of /work hidden, links inside shown as their target`

Fichiers must show what is really in the folder : no link leading outside, and a link inside shown
as the file it points to.

<details><summary>Checks, data, limits</summary>

- **Checks** — the top lists exactly `[animations, dir]`, `[notes.txt, file]` (no `evil`) ;
  `animations/intro` lists `clip.bin`, `CREDITS.md`, `index.html`, `clip.bin` of size 100000 with a
  numeric mtime ; `animations` lists `[intro, dir]`, `[notes-link.txt, file]` ; `dir=nope` is 404.
- **Data** — `clip.bin` is 100000 bytes of 7 ; `notes-link.txt` links to `notes.txt`.
- **Limits** — « dirs first » is not shown : in each folder the dir also sorts first by name.
  The link inside is checked for its kind only.
</details>

### `files : raw — inline vs download, HTML never served as HTML, ranges`

Opening an animation's `index.html` in Fichiers must show its text, never run its scripts ;
downloads and video seeking need the right headers.

<details><summary>Checks, data, limits</summary>

- **Checks** — raw `index.html` : `text/plain; charset=utf-8`, a CSP with `sandbox`, `nosniff`,
  `inline; filename="index.html"` ; `download=1` : `application/octet-stream` and
  `attachment; filename="notes.txt"; filename*=UTF-8''notes.txt` ; `bytes=2-4` → 206, `234`,
  `bytes 2-4/10` ; `bytes=-3` → `789` ; `bytes=20-` → 416, `bytes */10` ; a folder → 400 ; the
  inside link → `0123456789` ; `parseRange` gives `[0, 4]`, `false` for two ranges, `null` for none.
- **Data** — `index.html` holds `<script>alert(1)</script>` ; `notes.txt` is `0123456789`.
- **Limits** — « never as HTML » rests on the headers ; non-ASCII download names and `If-Range`
  are not tried.
</details>

### `files : upload — streamed, refuses an existing name unless overwrite=1, no temp file left`

Sending a file must never replace one by accident, and the chat's drops must get a free name
instead of overwriting.

<details><summary>Checks, data, limits</summary>

- **Checks** — `photo été.txt` → 201 and exactly `{ path: 'animations/photo été.txt', size: 7 }` ;
  the same name → 409, content kept ; `overwrite=1` → 201, content `autre` ; over a folder → 409 ;
  `dir=missing` → 404 ; three `unique=1` drops → `uploads/drop.png`, `drop-2.png`, `drop-3.png` ;
  `.env` twice → `uploads/.env`, `uploads/.env-2` ; a declared `MAX_UPLOAD + 1` → `413` before any
  body, no `big.bin` ; no `.part` file left.
- **Data** — short text bodies ; the 413 goes through a raw TCP socket ; `MAX_UPLOAD` from
  `server/files.mjs`.
- **Limits** — a leftover temp file not ending in `.part` would pass ; streaming is measured by the
  1 GB test, not here.
</details>

### `files : zip — streamed, lists and extracts with unzip -t, symlinks out of /work left out`

« Télécharger le dossier » must give a valid zip of what is in the folder, without the files a link
points to outside.

<details><summary>Checks, data, limits</summary>

- **Checks** — `check=1` → 200 ; the zip is `application/zip`, `attachment; filename="animations.zip"`,
  no content-length ; `unzip -t` says `No errors detected` ; its names are exactly the three intro
  files, `notes-link.txt` and `photo été.txt` ; `CREDITS.md` and `clip.bin` extract byte for byte ;
  zipping the root gives `work.zip`.
- **Data** — the fixture, plus `photo été.txt` left by the upload test (this test runs after it).
- **Limits** — the zip is stored, not compressed, so the « no `SECRET` » check reads the real bytes
  and does see a leak. A leak needs two guards broken at once, the walk's `isInside` and the
  `openInside` check of each file : removing only one leaves the test green (the other still
  holds). Needs `unzip` on the machine.
</details>

### `files : 1 GB sparse upload is streamed — server memory stays flat`

Sending a large video must not load it in the server's memory, or a big file would crash the
studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — the 1 GiB upload → 201, the file is exactly 1024³ bytes ; the server's peak memory
  (VmHWM) after it grew by less than 32 MB over its peak after a 64 MB upload. The time is
  printed, not asserted.
- **Data** — a sparse 1 GiB file made with `ftruncate` ; `files.mjs` alone in a child process, its
  memory read from `/proc/self/status`.
- **Limits** — the child runs `files.mjs` without `server.mjs` ; Linux only (`/proc`) ; up to 180 s.
</details>

### `files : delete — Origin-checked, protected names and folders refused, links removed not followed`

« Supprimer » must never remove the studio's own files, Claude's settings or anything outside
`work/` ; a link is removed, never what it points to.

<details><summary>Checks, data, limits</summary>

- **Checks** — no Origin or a foreign one → 403, file kept ; 15 protected paths (the root,
  `animations`, `uploads`, `CLAUDE.md`, `package.json`, `.claude/settings.json`, `node_modules/x/i.js`…)
  → 403 with a message ; escapes → 400 or 403 ; `/etc/passwd`, `a\b` → 400 ; a missing file → 404 ;
  `animations/gone` → 200, `{ deleted: 'animations/gone' }`, gone with its contents ; both links →
  200, `SECRET` untouched ; the listing's `deletable` flags match (`notes.txt` true, the protected
  ones false, `animations/intro` true).
- **Data** — extra files `animations/gone/sub/a.txt`, `scratch/keep`, `.claude/skills`, the protected
  names written as `keep`, two links out.
- **Limits** — the protected list is copied in the test : a new protected name is checked only once
  someone adds it here.
</details>
