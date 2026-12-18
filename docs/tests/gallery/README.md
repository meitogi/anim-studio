> Français : [README.fr.md](README.fr.md)

# Gallery — the tests (`test/gallery/`)

These tests keep the gallery usable with hundreds of animations, and keep its server side closed : the runtime's answers, the listing, the export upload, the preview's address. Screens run in jsdom with `fetch` faked ; the routes run on real local servers over a temporary `work/`.

Feature page : [gallery](../../features/gallery/README.md) · The book : [README.md](../README.md)

## `test/gallery/gallery-scale.test.mjs`

Screen in jsdom : the real `index.html` with `web/gallery.js` and `web/projects.js` ; `fetch` answers 120 animations `a-1` … `a-120` (the last twenty titled « Zèbre qui court ») and a project `zoo` holding the odd ones ; `thumbnail` is a stub in the first tests, the real `web/thumbs.js` over a fake IndexedDB in the last three.

### `« Afficher plus » : 48 cards, then 48 more per click ; the count says how many`

A large gallery opens fast and stays readable : it draws 48 cards, then more on demand, never all of them at once.

<details><summary>Checks, data, limits</summary>

- **Checks** — `PAGE` is 48 ; the 120 cards are in the list, 48 shown (`a-1`, `a-2` first) ; « 120 animations » ; « Afficher plus » visible ; one click 96, a second 120 and the button hidden ; no `iframe` in the list.
- **Data** — the 120 animations of the stub.
- **Limits** — « shown » means without the `hidden` / `beyond` classes : the cards are not laid out, so a card cut off by CSS passes.
</details>

### `search and project box filter the whole list, not only the shown cards ; « 20 sur 120 »`

Searching or picking a project must look through every animation, not just the 48 on screen, or matches stay hidden.

<details><summary>Checks, data, limits</summary>

- **Checks** — with « only this project » stored on, searching `zebre` shows exactly `a-101` … `a-120`, count « 20 sur 120 », no « Afficher plus » ; cleared, « 120 animations » ; project `zoo` gives « 60 sur 120 », 48 shown all from the project, one click shows the 60.
- **Data** — `anim-studio.onlyProject.gallery` = `'1'` in localStorage ; the `zoo` project of the stub.
- **Limits** — only an unaccented word is searched (`zebre` against « Zèbre ») ; the project list is the stub's, never a real `project.json`.
</details>

### `sort : « Récentes » or « Nom » (numbers in order), remembered`

Sorting by name must put `a-10` after `a-9`, and the choice must survive a reload.

<details><summary>Checks, data, limits</summary>

- **Checks** — options « Récentes », « Nom », placed right after the search field ; « Nom » shows `a-1` … `a-4` first and `a-10` tenth ; `anim-studio.gallerySort` = `name` ; « Récentes » keeps the server's order ; a new page with `name` stored, fed the list reversed, starts sorted by name.
- **Data** — the stub's list, then the same list reversed.
- **Limits** — only `a-N` names are sorted by name ; upper and lower case are tried under « Récentes » only.
</details>

### `one live card at a time : hover or focus plays it, leaving stops it`

Only the card under the mouse or the focus plays live : a gallery playing every animation at once would freeze the machine.

<details><summary>Checks, data, limits</summary>

- **Checks** — hover on card 1 : one live frame `a-1`, src `…/animations/a-1/` (no `?thumb`) ; `anim:ready` from the page itself does not mark it ready, from the frame it does ; hover card 2 → `a-2` only ; focus on card 1 → `a-1` ; leaving → none.
- **Data** — the first two cards of the stub ; messages dispatched by the test with the `source` it picks.
- **Limits** — the frame is an empty jsdom frame, no animation runs in it.
</details>

### `thumbnails : asked only for the shown cards, once per date ; the picture, the format, a clear failure`

Still thumbnails are computed only for the cards shown, once per version of the animation, and a failure is said on the card.

<details><summary>Checks, data, limits</summary>

- **Checks** — 48 thumbnails asked (not 72) ; card 1 `done`, `img` `blob:a-1`, format line starting `9:16 · ` ; card 2 `error`, note « Pas de miniature », its title holds « pas de canvas » ; after « Afficher plus » 96 ; `a-1` dated 5 s later and refreshed → 97, last key `a-1@<new date>`.
- **Data** — a `thumbnail` stub answering 1080×1920 pictures, rejecting `a-2` ; `thumbKey` replaced by `name@mtime`.
- **Limits** — `thumbs.js`'s own cache is not run here (the next tests do) ; the key is the test's own stub.
</details>

### `Pages list : « Afficher plus » beyond 48 pages too`

A project with many plan pages gets the same « Afficher plus » as the gallery, so the Pages list stays short.

<details><summary>Checks, data, limits</summary>

- **Checks** — 50 page buttons → 48 not `beyond` and the « more » button visible ; one click → 0 `beyond`, button hidden.
- **Data** — 50 `li` / `button` (`p0` … `p49`) appended to `#pages-list` by the test.
- **Limits** — the pages are the test's own DOM, not pages read from a project.
</details>

### `thumbs : key = name + date ; poster time = the declared poster, else 40 %`

The thumbnail is cached under name and date, and taken at the moment the animation chose, else at 40 % of its length.

<details><summary>Checks, data, limits</summary>

- **Checks** — `thumbKey` of `titre` at `1765000000123` is `titre@1765000000123` ; `posterTime` : duration 10 → 4 ; poster 2.5 → 2.5 ; 0 → 0 ; 30 → 10 ; -1 → 4.
- **Data** — plain objects ; the real `thumbs.js` in jsdom with a fake IndexedDB.
- **Limits** — a poster given as text is not tried.
</details>

### `thumbs : a stored picture of the same date is used as is ; another date is captured, at the poster, and stored`

A thumbnail already stored is reused ; a changed animation is captured again at its poster time and stored.

<details><summary>Checks, data, limits</summary>

- **Checks** — record `old@1` returned as is (1080×1080), no capture frame, no seek ; for date 2 a capture frame `…/animations/old/` with sandbox `allow-scripts allow-same-origin`, after `anim:ready` (5 s, poster 1.25, 1920×1080) one seek at 1.25, result 1920×1080, record stored as `old@2`, frame removed.
- **Data** — a fake IndexedDB (`get` and `put` only) seeded with `old` ; `toBlob` stubbed.
- **Limits** — no real IndexedDB : transactions and storage errors are not run.
</details>

### `thumbs : one capture at a time`

Thumbnails are captured one after the other, so opening the gallery never spawns dozens of hidden animations at once.

<details><summary>Checks, data, limits</summary>

- **Checks** — two thumbnails asked together : one capture frame (`/a/`), `b` waits ; `a` ready (10 s) → the one frame is `/b/` ; `b` ready (2 s) → seeks `[4, 0.8]`.
- **Data** — the fake IndexedDB and frame stub of the thumbs tests.
- **Limits** — counts the frames in the DOM, not the order of the captures themselves.
</details>

## `test/gallery/gallery.test.mjs`

Unit and in-process server : `runtime/anim-runtime.js` with a recording timeline, `listAnimations` / `listReferences` of `server/gallery.mjs` on a temporary folder, the gallery routes on a local HTTP server, the page server and the preview server started on free ports.

### `runtime : describe fills defaults and refuses odd values`

An animation that declares nothing, or odd values, still gets a usable size, rate and length.

<details><summary>Checks, data, limits</summary>

- **Checks** — `describe({})` is `{ duration: 5, fps: 30, width: 1920, height: 1080, background: 'transparent' }` ; valid values come back as given ; fps 23 → 30 ; duration -1 → 5.
- **Data** — inline objects.
- **Limits** — width, height and background are never given wrong values.
</details>

### `runtime : seek pauses, seeks (clamped), waits two frames, then returns the bitmap with its id`

Every exported frame and thumbnail goes through this seek ; it must pause, land on the time, wait for the drawing, then send the picture.

<details><summary>Checks, data, limits</summary>

- **Checks** — seek 1.5 id 7 → `{ type: 'anim:frame', t: 1.5, id: 7, bitmap }` ; calls pause then seek 1.5 ; order `frame, frame, capture` ; seek 9 on a 2 s animation answers t 2.
- **Data** — a recording timeline, `capture` and `nextFrame` stubs, a 2 s animation.
- **Limits** — the timeline is not GSAP ; a negative time is not tried.
</details>

### `runtime : info, play from t, pause, capture failure, unknown messages`

The page and the animation speak one small protocol ; these answers are what Aperçu, the gallery and the export rely on.

<details><summary>Checks, data, limits</summary>

- **Checks** — `anim:info` → `{ type: 'anim:info', duration: 2, fps: 25, width: 1920, height: 1080, background: 'transparent', params: {}, values: {} }` ; play at 0 and pause answer null, calls seek 0, play, pause ; a capture throwing `tainted` → `{ type: 'anim:error', t: 1, id: 3, message: 'tainted' }` ; an unknown message and `null` → null.
- **Data** — a recording timeline and a capture that throws.
- **Limits** — a timeline whose seek throws is not tried.
</details>

### `listAnimations : index.html required, meta.json read, CREDITS.md seen, its <title>, newest first`

The gallery lists only real animations, with their title and credits, newest first ; a broken `meta.json` must not hide one.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `animations/` → `[]` ; names `new`, `broken-meta`, `old` ; `new` is `{ name: 'new', title: 'Nitrites & titre', mtime: 2000000, credits: true, duration: 3, fps: 60 }` ; `old` has title `''` ; `broken-meta` no duration ; references : `a.webm`, `b.mp4` only.
- **Data** — a temporary `work/` : `old`, `new` (a `<title>` with `&amp;` over two lines, `meta.json`, `CREDITS.md`), `broken-meta` (`{nope`), `no-index`, `.hidden` ; a references folder with `b.mp4`, `a.webm`, `notes.txt`, `.x.mp4`.
- **Limits** — one title only tests the entity and line handling ; a non-numeric duration in `meta.json` is not tried.
</details>

### `page routes : Origin-checked listing, streamed exports, vendor build`

Only the studio page may list animations or write a video, a video never overwrites another, and the encoder library is served.

<details><summary>Checks, data, limits</summary>

- **Checks** — listing : 200 from the page, 403 from the preview's address or with no Origin ; upload of 300 000 bytes → `{ path: 'exports/exemple.mp4', size: 300000 }`, bytes identical, a second one → `exemple-2.mp4`, the first unchanged ; refused : `..%2Fevil.mp4`, `x.exe`, `.hidden.mp4` (400), wrong type (415), foreign or no Origin (403), GET (405) ; `/vendor/mediabunny.mjs` → 200, JavaScript holding `VideoSampleSource`, 403 for another host ; `/api/token` is not answered here.
- **Data** — a temporary `work/` with `animations/exemple/` ; `handleGallery` on a bare HTTP server that answers 418 when it passes.
- **Limits** — the routes run without the page server around them ; only the listed Origin, host and type combinations are tried.
</details>

### `page CSP lets the preview origin in as frame and media, following the port block`

The page's security policy must let the preview's address in as a frame and as media, on whatever ports the studio uses.

<details><summary>Checks, data, limits</summary>

- **Checks** — `previewOrigin` : `localhost:26300` → `http://localhost:26301`, `127.0.0.1:27000` → `http://127.0.0.1:27001` ; `pageCsp` ends with `frame-src http://localhost:27001; media-src 'self' http://localhost:27001` ; `GET /` on the real page server : 200, the header holds `frame-src http://localhost:26301` and `frame-ancestors 'none'`, the page loads `gallery.js`.
- **Data** — port numbers in strings ; the real page server.
- **Limits** — the policy is matched piece by piece, not as a whole.
</details>

### `preview origin : serves /work through Vite, read-only, no /api, no way out of /work`

The preview's address runs what Claude wrote ; it must serve `/work` and the runtime, and nothing else : no API, no file outside, no secrets.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/animations/exemple/` → 200 with a `<canvas`, CSP `default-src 'self'` and `frame-ancestors http://localhost:26300`, no script or connect access to the page ; `/anim-runtime.js`, `/pages-runtime.js` served ; an import of `/anim-runtime.js` resolved and served ; `../etc/passwd` in three spellings, `/@fs/etc/passwd`, `/api/token`, `/api/animations` → ≥ 400 without `root:` ; `/.env` without `SECRET` ; POST → 405 ; foreign host → 403.
- **Data** — the repo's `template/animations/exemple` copied into a temporary `work/`, a `.env` holding `SECRET=1`.
- **Limits** — a way out is detected only by the text `root:` ; other files outside `/work` are not probed.
</details>
