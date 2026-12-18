> Français : [README.fr.md](README.fr.md)

# Core and app (`core-split`)

![The page's « Mettre à jour » asks the gateway, which fetches and checks the signed app, writes it into the app-code volume ; core's launcher reads it and restarts the app server ; the page reloads](schema.png)

anim-studio is two parts with two numbers : **anim-studio core** (Node, Claude Code, ffmpeg, the
animation libraries, the gateway ; heavy, rarely changed) and **anim-studio** (the page, its
server, the runtime, the template ; under 1 MB). The header shows « anim-studio 0.2.0 », core on
hover. A new app installs from the page in two clicks, without a terminal.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **Click** — the header's chip « Mise à jour disponible (0.2.1) » opens a small panel : what
   changes, the size, « le moteur ne change pas ». « Mettre à jour » asks the gateway ; while
   Claude works, it waits for the end of its answer. The request carries nothing to choose.
2. **Fetch and check** — the gateway reads `app.json` and its signature from the latest GitHub
   Release, checks the signature against the key baked in core, refuses an app asking another
   core or not newer than the installed one, then fetches the archive and checks its size,
   sha256 and every path.
3. **Writes** — only then, the app goes into the app-code volume as `<version>/`, and `current`
   names it. The previous version stays beside it.
4. **Reads** — core's launcher, in the app container, sees `current` change. The volume is
   read-only there : Claude and its commands cannot change the app.
5. **Restarts** — the launcher stops the app server and starts the newest valid app : the
   volume's or the image's, whichever is newer, with core's toolkit. A new app that dies at
   start is replaced by the previous one, and the page says so.
6. **Reload** — the page waits for the server, reloads, and the studio asks to be unlocked
   again (the access to Claude lives in the server's memory). Sessions and `work/` stay.

A new core (Node, SDK, toolkit) still comes through the install command, rarely ; the panel then
says so instead of offering the button. 0.1.4 → 0.2.0 goes through the same install command too.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The chip and the panel | the page (`web/version.js`, `web/update.js`) | the versions, the offer, the click, the wait |
| The update path | the gateway (`gateway/update.mjs`) | fetch, check, write the volume |
| The app-code volume | Docker | read-write in the gateway, read-only in the app container |
| The launcher | the app container (`core/launch.mjs`) | runs the newest valid app, falls back |
| The images | ghcr.io | `anim-studio-core:1.0.0` once per core version ; `anim-studio:0.2.0` = core + one thin app layer |

### What an update downloads

Measured on the published images (lane `core-split-design`, `tools/measure/update-download.mjs`) :
0.1.1 → 0.1.4 re-downloaded 477 to 568 MB each time, even when no app file changed, because each
rebuild gave every heavy layer a new identity. Now each core layer is built with fixed file dates
and `COPY --link` : two builds from nothing give the same layers, all but the system packages'
(apt, 40 MB, which dates its files) — `tools/measure/core-repro.sh`. Core is built once per core
version anyway, and an app release reuses it by digest.

| Change | 0.1 | Now | Gesture |
|---|---|---|---|
| `web/` or `server/` | 477 MB | 0.9 MB | 2 clicks |
| SDK / Claude Code, toolkit, base image | 477-567 MB | that layer (227, 122, ~130 MB) | install command |

### The data

The volume holds `current` and two app folders ; core carries `core/VERSION`, the release key
and its toolkit manifest ; the Release carries `app.json`, `app.json.sig` and the archive.
Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `core/VERSION` — core's semver (1.0.0). `core/inputs.json` — the hash of every core input at
  that version ; `scripts/core-inputs.mjs` refuses a new hash without a new version.
- `core/launch.mjs` — the container's command : `listApps()`, `pickApp()`, `launch()` (start,
  switch on `current`, fallback within `START_GRACE`).
- `core/semver.mjs` (`satisfies`, `compareVersions`), `core/tar.mjs` (`pack`, `unpack` : regular
  files only).
- `core/update.pub` — the release key, Ed25519 PEM. **Not committed yet** : without it the
  gateway answers `enabled: false` and the page falls back to the GitHub tags check of 0.1.
- `gateway/update.mjs` — `createUpdater()` (`status`, `install`), `readManifest()`,
  `checkArchive()`, `writeApp()`, `handleUpdate()` ; wired in `gateway/gateway.mjs` on the page
  origin, `originAllowed` checked.
- `scripts/app-archive.mjs` — builds and signs the archive (CI : secret `UPDATE_SIGNING_KEY`) ;
  `--keygen` makes a test pair. `scripts/core-layers.mjs` — the CI check that the app image kept
  core's layers.
- `Dockerfile` — stages `deps`, `ffmpeg`, `toolkit`, `extras` → target `core` ; `FROM ${CORE} AS
  app` + one `COPY --link` layer. `gateway/Dockerfile` copies `core/` to `/opt/core`.
- `.github/workflows/image.yml` — core and gateway only when `anim-studio-core:<core/VERSION>` is
  missing ; the app on core by digest ; the layer check ; the archive on a draft Release.
- `compose.yaml`, `compose.release.yaml` — volume `app-code` ; gateway image at
  `${ANIM_STUDIO_CORE_VERSION:-latest}` ; `ANIM_STUDIO_UPDATE_URL` (a local test release).
- `server/server.mjs` — `/api/info` adds `core` and `fallback`. `server/terminal.mjs` — xterm
  found by `require.resolve` (core's `node_modules` from either place).

### Formats

`app.json` `{ version, core, size, sha256, notes }`, signed as bytes ; refusal codes ; the volume
layout ; the launcher's env and log lines : [DATA.md](DATA.md).

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/core-split/](../../tests/core-split/README.md)
`test/core-split/` : `archive` (tar, semver, what is archived), `update` (a test key made in the
test : install, bad signature, wrong sha256, wrong core, truncated archive, a path outside the
app, nothing written each time ; the Origin check), `launch` (fake apps : newest valid, toolkit
and core refusals, switch, fallback), `core-inputs` (each kind of core change moves the hash ;
no new record without a new version), `release` (Dockerfile targets, compose volume, CI steps,
the layer comparison), `page` (one header line, hover, Aide line and Copier, chip → panel → wait
while Claude works → POST, refusals). Not tested here : the CI run itself and amd64 ;
`tools/measure/core-repro.sh` and a dind run cover the builds on arm64.

### Invariants

- Nothing is written in the volume before every check passed ; `current` is written last.
- The app container mounts the volume read-only ; only the gateway writes it.
- An app release never changes core : same layer digests (CI), same inputs hash (test).
- The image's app always remains a last resort : the studio starts even with a broken volume.

</details>
