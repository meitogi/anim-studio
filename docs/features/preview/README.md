> Français : [README.fr.md](README.fr.md)

# Aperçu (`preview`)

![Aperçu opens the animation in a frame on the preview origin, served read-only from work/ by Vite ; the animation reads its saved params.json and tells Aperçu it is ready ; « Enregistrer » in Réglages sends the values to the studio server, which writes params.json](schema.png)

Aperçu plays one animation in its tab : play, pause, replay, a timeline to drag, image by image,
a background (checkerboard, black, green or a reference video) and a format. « Comme la vidéo »
plays it as the export will. Réglages changes the settings the animation declares, live, and
« Enregistrer » keeps them.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **Opens** — opening an animation (a Galerie card, a chat card, an address
   `/animation/<nom>`) gives it a tab ; Aperçu loads `/animations/<nom>/` in a frame on the
   preview origin. Each tab keeps its own frame : switching tabs reloads nothing.
2. **Serves** — the preview server, Vite inside the `app` container, serves `/work` read-only, and
   the runtime `/anim-runtime.js` from the image ; it reloads the animation when Claude edits it.
3. **Saved values** — the animation calls `register({ params, build, … })` ; the runtime reads its
   `params.json`, keeps the values that fit what the animation declares, and builds it.
4. **anim:ready** — the runtime tells Aperçu the duration, frame rate, size, settings and values.
   Aperçu then drives it with messages : play, pause, go to an instant (it answers with the
   picture), new values.
5. **« Enregistrer »** — Réglages shows one field per declared setting (text, number, range,
   colour, list, box), grouped ; each change is sent to the animation at once. « Enregistrer »
   sends the values to the studio server ; « Valeurs par défaut » puts the declared ones back.
6. **Writes** — the server writes `params.json` in the animation's folder. Until then,
   « Non enregistré » : an export takes the values on screen.

« Comme la vidéo » asks the animation for each image at the export's frame rate, and with motion
blur blends several instants per image, as the export does. Before writing « Animation prête »,
Claude runs `runtime/check.mjs` : the animation must start and be placed at five instants.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| Aperçu | the page | the bar, the timeline, the keys, one frame per tab, « Comme la vidéo » |
| Réglages | the page, under or beside Aperçu | the form, live values, « Enregistrer » |
| The runtime | in the animation's frame, on the preview origin | `register()`, the messages, `params.json` read |
| The preview server | its own process in the `app` container (Vite under bubblewrap), never the studio server's | serves `/work` read-only on the page's port + 1 |
| The check | a Node process Claude runs | starts the animation without a browser, places it at 0, 25, 50, 75, 100 % |

### The data

The one file is `params.json`, the saved Réglages values. Each tab's place (time, background,
format, unsaved values) is kept by the browser with the tabs. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `web/preview.js` — `open(name)`, `frameAt(t)` (one picture), `seekTo()`, `step()` (« Comme la
  vidéo »), `showTab()` / `hold()` (a frame per tab), `PREVIEW` (the page's port + 1),
  `animationUrl()`.
- `web/params.js` — the Réglages form : `render()`, `read()`, `send()`, `refresh()`, the save.
  `web/params.css` — its look.
- `server/params.mjs` — `PUT /api/animations/<nom>/params` : `checkValues()`, `save()`.
- `runtime/anim-runtime.js` — `register()`, `describe()`, `describeParams()`, `coerceValue()`,
  `mergeValues()`, `applyValues()`, `handleMessage()`, `serialRebuild()` (the latest values win). First line : `anim-runtime 5`.
- `runtime/check.mjs` — `node /opt/anim-studio/runtime/check.mjs animations/<nom>` ; exit 0 good,
  1 failed, 2 not checkable without a browser (WebGL).
- `runtime/vite.config.mjs` — `runtimes(dir)`, the plugin that serves the runtimes from the image ;
  its default export is for Claude's `vite build`.
- `server/preview.mjs` — `startPreviewProcess()` starts the preview in its own sandboxed process,
  restarts it when it dies and stops it with the server ; `sandboxArgs()`, `previewEnv()`.
  `server/preview-child.mjs` — that process : Vite over `/work`, one pipe back to the server.
- Outside the feature : `startPreview()` in `server/gallery.mjs`, motion blur in `web/blur.js`,
  the export bar in `web/export.js`, the keys in `web/shortcuts.js`.

### Formats

- The messages between Aperçu and the animation, the route, `params.json` : [DATA.md](DATA.md).
- Frame rates an animation may declare : 24, 25, 30, 60 (else 30). Defaults : 5 s, 30 i/s, 1920 × 1080.
- A picture is awaited 10 s ; « Comme la vidéo » steps at the export's frame rate.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/preview/](../../tests/preview/README.md)
- `test/preview/params-runtime.test.mjs`, `params-dom.test.mjs`, `params-api.test.mjs` — the
  runtime's values, the form, the route and its refusals.
- `test/preview/preview-goto.test.mjs`, `preview-tabs.test.mjs` — « Aller à », the step buttons,
  one frame per tab, state after a reload, the timeline.
- `test/preview/check.test.mjs`, `check-slow-build.test.mjs` — the check on fixtures.
- `test/preview/process.test.mjs`, `postcss-config.test.mjs` — code from `/work` runs in the
  preview's process, without the token ; under bubblewrap it sees no other process and writes only `/work/pages` (skipped where
  bubblewrap is not installed, run in the app image : [SECURITY.md](../token-pin/SECURITY.md)).
- `test/gallery/gallery.test.mjs` — the runtime's seek and messages, the preview origin.
- `test/export/export-preview.test.mjs` — « Comme la vidéo » with and without motion blur.
- Not tested : Vite's reload when Claude saves a file, the check on a real animation in a browser,
  « Enregistrer » that fails after Aperçu already took the values as saved.

### Invariants

- Vite never runs in the studio server's process. Its own is given no token and no way to name
  another process, is sent nothing by the server, and writes only `/work/pages` : what Claude
  writes in `/work` runs there.
- The animation never runs in the page : only on the preview origin, which serves `/work`
  read-only and the runtimes (no `/api`, no `..` ; the pages' file API aside).
- Aperçu takes messages from that origin only ; the runtime only from its parent window.
- `params.json` holds only strings, numbers and booleans, written by a temporary file renamed.
- A value of the wrong type falls back to the setting's default ; a number out of bounds is
  brought back within them.

</details>
