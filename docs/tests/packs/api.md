> Français : [api.fr.md](api.fr.md)

# `test/packs/api.test.mjs`

The API behind Paramètres › Stockage : the list of packs, their last use, their removal.
Chapter : [README.md](README.md)

## `test/packs/api.test.mjs`

Unit : `createPacks`, `animationsUsing` of `server/packs.mjs`, `readRecord` of `runtime/packs.mjs`,
`pageRefusal` of `server/page-guard.mjs` ; and the real `createServer` on a local port for the HTTP
routes. The store : `rapier` (27.1 MB, last used 41 days ago), `rive` (6.7 MB, 90 days),
`dotlottie` (25.6 MB, installed 2 days ago), an install in progress `.rive-123` ; animation `des`
imports rapier. Written with `test/packs/store.mjs`, clock fixed at 2026-12-18 12:00 UTC.

### `list : a pack unused 30 days and over 20 MB comes first, flagged ; size, last use and importers carried`

Stockage must point at the pack worth removing — big and unused — and say who still imports each.

<details><summary>Checks, data, limits</summary>

- **Checks** — the list is `rapier` (« Physique Rapier », proposed, 27 100 000, used by `des`),
  `dotlottie` (not proposed, 25 600 000, used by `lottie`), `rive` (not proposed, 6 700 000, none) ;
  rapier's last use and install dates and its packages are carried ; `PROPOSE_AFTER` is 30 days.
- **Data** — the store above ; three catalogue labels.
- **Limits** — the 20 MB and 30-day thresholds are not tried at their edge.
</details>

### `animationsUsing : imports in the animation’s sources only, not its node_modules`

A pack must count as used only when an animation's own code imports it, not a library inside its
folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — rive, imported only under `animations/des/node_modules`, gives `{ rive: [] }` ; a
  `gsap` import in `autre/index.html` gives `{ x: ['autre'] }` ; a missing work folder gives
  `{ x: [] }`.
- **Data** — the work folder of the setup.
- **Limits** — the node_modules case is shown with one pack.
</details>

### `used : stamps the last use at most once a minute per pack, in the store’s stamps file`

« servi il y a … » must be right without the preview rewriting a file at every request.

<details><summary>Checks, data, limits</summary>

- **Checks** — `used('rapier')` writes the current time in the stamps file ; 30 s later nothing
  changes, 90 s later the new time is written and the list shows it ; the pack's own record keeps
  its date ; `used('absent')` adds nothing to the store.
- **Data** — one pack and a clock moved by the test.
- **Limits** — the minute is tried at 30 s and 90 s only.
</details>

### `links Claude leaves in the store never make the server read or write elsewhere`

Claude can write in the store : a link planted there must not let the server overwrite or read a
file elsewhere.

<details><summary>Checks, data, limits</summary>

- **Checks** — a link at the stamps' temporary name, then the stamps file itself made a link : the
  target file keeps `{"name":"rapier","secret":"untouched"}` and the stamps file is a plain file ; a
  `pack.json` that is a link, and a pack folder that is a link, both read as `null` ; the list is
  empty.
- **Data** — a « victim » file beside the store ; links made by the test.
- **Limits** — a store root that is itself a link is not tried.
</details>

### `GET and DELETE /api/packs : removing frees the folder and names the animations that import it`

Removing a pack must free its folder, say which animations used it, and refuse anything that is not
an installed pack.

<details><summary>Checks, data, limits</summary>

- **Checks** — GET answers 200 with `rapier`, `dotlottie`, `rive` ; DELETE of rapier answers 200
  `{ removed: 'rapier', size: 27100000, usedBy: ['des'] }` and the folder is gone ; again : 404 ;
  `..` : 404 ; `.rive-123` : 404 and the folder stays ; DELETE from `http://evil.test` : 403 and
  `rive` stays.
- **Data** — the real server on a local port over the setup's store.
- **Limits** — the refused requests are checked by status, not by body.
</details>

### `a page (X-Anim-Page) reads the list but cannot remove a pack`

A plan page Claude wrote may show the packs, never remove one.

<details><summary>Checks, data, limits</summary>

- **Checks** — `pageRefusal` with `x-anim-page` gives `''` for `GET /api/packs` and a refusal for
  `DELETE /api/packs/rapier`.
- **Data** — inline request objects.
- **Limits** — the guard is called directly, not over HTTP ; the refusal text is not checked.
</details>

### `the page’s origin never serves the store`

Code in the store must never be served on the studio page's own address, where it would run next to
the token.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/@fs<store>/rapier/pack.json`, `/packs/rapier/pack.json` and
  `/node_modules/.vite/deps/x.js` each answer 404.
- **Data** — the real server over the setup's store.
- **Limits** — three paths ; the preview's own address is the subject of `resolve.test.mjs`.
</details>

### `fixed parts : sizes on disk, links not followed, a part with no path left out, measured once`

Stockage shows what cannot be removed with its size : the number must be the files on disk, never what a link points to, and the walk (≈ 3 s on a real install) must run once.

<details><summary>Checks, data, limits</summary>

- **Checks** — `diskSize` of a folder holding a link to a 5 000-byte file is 300 (the link not followed), `null` for a missing path ; `fixedParts` gives app, claude-code, toolkit, ffmpeg in order ; `fixedSizes()` gives 152, 1 000, 300, 90 bytes (ffmpeg : only `ff*` and `libav*` files, the `.so` link skipped), leaves out a part with no path, names where it measured, and returns the same promise twice.
- **Data** — a temp tree written by the test.
- **Limits** — the real install's folders are measured by hand (report of the change), not here.
</details>
