> Français : [README.fr.md](README.fr.md)

# Galerie (`gallery`)

![The studio server reads the folders of work/animations/ and gives the list to the Galerie ; for each card the Galerie opens the animation in a hidden frame, gets one picture at its poster time and keeps it in the browser's cache ; « Ouvrir » opens Aperçu, « Ajouter au prompt » names the animation in the chat](schema.png)

Galerie shows every animation of `work/animations/` as a still card, newest first : search, sort,
open it, name it in the chat with « Ajouter au prompt », or delete it. Hovering a card plays the
animation. The stills are made in your browser and kept there.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **Reads** — the server lists the folders of `work/animations/` that hold an `index.html` : the
   page's `<title>`, the `duration` and `fps` of `meta.json`, whether `CREDITS.md` is there, and
   the date of the newest file at the top of the folder.
2. **The list** — the Galerie asks for it when the page loads, after each of Claude's turns, and
   on its refresh button. It shows 48 cards, then 48 more with « Afficher plus » (or when that button comes into view).
3. **Opens** — for a card coming into view, the Galerie opens the animation in a hidden frame,
   on the preview origin, one animation at a time.
4. **One picture** — the animation is set at its declared `poster` time (else 40 % of its
   duration) and sends back that frame ; it is
   shrunk to 480 px wide. If it fails, the card says « Pas de miniature ».
5. **Kept by date** — the still is stored in the browser with the folder's date : it is taken
   again only when the animation changes.
6. **« Ouvrir »** — the button, or a click on the still, opens the animation in its own Aperçu tab.
7. **« Ajouter au prompt »** — types `@animations/<name>/` in the chat's box ; dragging the card
   onto the chat does the same. Nothing is sent or uploaded.

Delete asks first (« Supprimer « nom » ? »), then erases the folder from `/work` ; it cannot be
undone. « + Ajouter des fichiers », or files dropped on the Galerie, go to `work/uploads/`.
The search and « Uniquement du projet en cours » come from `projects`.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The Galerie | the page | cards, « Afficher plus », sort, live play on hover, add files, delete |
| The stills | the page, a hidden frame on the preview origin | one capture at a time, the browser's cache |
| The list | the `app` container | `/api/animations`, read from the folders at each request |
| The preview origin | its own process in the `app` container (Vite) | serves `/work` read-only to the frames (the pages' file API aside), on the page's port + 1 |

### The data

The animations are folders in `work/` ; the server keeps nothing about them. The browser keeps
one still per animation and the chosen sort. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/gallery.mjs` — `listAnimations(work)`, `listReferences(work)` (the reference videos
  for Aperçu), `handleGallery()` (the routes), `startPreview()` (the preview origin : Vite in
  middleware mode, its headers and content security policy ; run by `server/preview-child.mjs`). `saveExport()` and the
  `/vendor/mediabunny` routes there belong to `export`.
- `web/gallery.js` — `refresh()`, the cards, `pager()`, `sorted()`, `play()` / `stop()` (one live
  frame), `remove()`, `addFiles()`. `formatLabel()` gives `16:9`, `9:16`, `1:1`, `4:3`, `3:4`.
- `web/thumbs.js` — `thumbnail(anim)`, `capture(name)`, `shrink()` (WebP, 480 px), the queue and
  the IndexedDB store.
- `web/gallery.css` — the grid and the cards (it also holds Aperçu's and the export bar's styles).
- `template/animations/exemple/` — the sample animation (delivered by `examples`).
- Outside the feature : `frameAt()` and `animationUrl()` in `web/preview.js`, the runtime's
  `anim:seek`, `upload()` and `remove()` in `server/files.mjs`, `deletePath()` and
  `confirmBox()` in `web/confirm.js`, `tagMenu()` and the search in `web/projects.js`.

### Formats

- The list, the stored still, the routes : [DATA.md](DATA.md).
- A still : the frame at the animation's `poster` time, else at 40 % of its duration ; 480 px
  wide at most, WebP.
- Limits : 20 s for the frame to load, 10 s for the picture ; 4 GiB per added file.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/gallery/](../../tests/gallery/README.md)
- `test/gallery/gallery.test.mjs` — `listAnimations` (index.html needed, meta.json, a broken one
  ignored, CREDITS.md, title, order, dot folders), the routes and the Origin check, the page's
  content security policy, the preview origin read-only with no `/api` and no way out of `/work`.
- `test/gallery/gallery-scale.test.mjs` — 48 then 48, search and project box over the whole list,
  sort remembered, one live card, stills asked only for shown cards and once per date, a
  failure shown, one capture at a time.
- `test/chat/mention.test.mjs` — a card dragged on the chat, and « Ajouter au prompt ».
- `test/files/files.test.mjs` — the upload's free names and the folder delete the Galerie uses.
- Not tested : the delete button with its dialog and messages, « + Ajouter des fichiers » and its
  messages, « Ouvrir », the refresh after a turn, `formatLabel()` with real sizes.

### Invariants

- An animation is a folder of `work/animations/` with an `index.html` ; dot folders are skipped.
- Animations run only on the preview origin, never in the page : the Galerie listens only to its
  own frames' windows.
- Adding files never overwrites : a taken name becomes `name-2.ext`.
- A still is never used for a newer date of its animation.

</details>
