> Français : [README.fr.md](README.fr.md)

# Packs (`packs`)

![Claude's command installs a pack into the store ; an animation imports it, the preview and the build check resolve it after the folder and the toolkit and stamp its last use ; Paramètres › Stockage lists the packs and removes one](schema.png)

When an animation needs a library the toolkit lacks (Rapier physics, a `.lottie` or `.riv`
player), Claude installs its **pack** with one command. The pack stays for every animation ;
Paramètres › Stockage shows its size and last use, and removes it in one click.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **Installs** — Claude runs `node /opt/anim-studio/runtime/anim-pack.mjs add <pack>` : npm,
   with `--ignore-scripts`, installs the pack's pinned packages into a dot folder of `/packs`,
   writes its record, then renames it into place. A pack the toolkit ships installs nothing.
2. **Imports** — the animation imports the package by bare name.
3. **Resolves** — the preview, the build check and `check.mjs` look in the animation's folder,
   then the toolkit (`/node_modules`), then the store.
4. **Last use** — when the preview resolves an import from a pack, the server writes the date
   in the store's stamps file (at most once a minute).
5. **List** — « Stockage » shows one line per pack : name, size, « servi il y a N j ». A pack
   unused for 30 days and over 20 MB comes first, with « Libérer N Mo ». Under the packs,
   greyed and without a button, what the studio ships and Stockage cannot remove (the app,
   Claude Code, the toolkit, ffmpeg) with its size, measured once at the server's start.
6. **« Retirer »** — removes the pack's folder. When an animation imports it, the studio asks
   first and names it : Claude installs it again the next time it works on that animation.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The catalogue | `runtime/packs.json`, in the app | the eight packs, their packages at pinned versions |
| `anim-pack.mjs` | Claude's sandbox | installs a pack, lists the catalogue |
| The store | the `packs` volume at `/packs`, app container only | one folder per pack |
| The resolvers | the preview's Vite (its own process), the build check and `check.mjs` (Claude's sandbox) | the store after the folder and the toolkit |
| `/api/packs` | the server | the list, the removal, the last-use stamp |
| « Stockage » | Paramètres | the lines and their buttons |

### The data

Each pack's record (`pack.json`) holds its packages, install date and size ; one stamps file
holds each pack's last use ; nothing else is kept. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `runtime/packs.json` — the catalogue : five groups the toolkit ships today (`pixi`, `icons`,
  `noto`, `lottie`, `gl-transitions`) and three additions (`dotlottie`, `rapier`, `rive`).
- `runtime/packs.mjs` — `loadCatalogue()`, `isBundled()` (every package in the toolkit
  manifest), `readRecord()`, `writeRecord()`, `installedPacks()`, `packHolding()`,
  `folderSize()`, `packsResolver()` (Vite), `packsNodeResolve()` (Node hooks, `check.mjs`).
- `runtime/anim-pack.mjs` — `run(args)` : `list`, `add <pack>`.
- `server/packs.mjs` — `createPacks()` : `list()`, `used()`, `handle()` ; `animationsUsing()`.
- `web/storage.js`, `web/storage.css` — the Stockage tab.
- Outside the feature : `startPreview()` in `server/gallery.mjs`, `runtime/vite.config.mjs`,
  `runtime/check.mjs` ; the `packs` volume in `compose.yaml` and `compose.release.yaml`, `/packs`
  owned by uid 1000 in the `Dockerfile` ; the guide's « Packs » paragraph
  (`template/.claude/CLAUDE.md`).

### Formats

- The record and the API : [DATA.md](DATA.md).
- Moving the five groups out of the image is one manifest change plus a core version :
  `tools/measure/toolkit-switch.mjs` prepares and measures it.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/packs/](../../tests/packs/README.md)
- `test/packs/catalogue.test.mjs` — names, pinned versions, the five groups at the toolkit's
  versions, the catalogue outside the core inputs.
- `test/packs/command.test.mjs` — `add` with an npm stand-in : `--ignore-scripts`, the record,
  nothing left on failure ; `list`.
- `test/packs/resolve.test.mjs` — a real Vite build with the config Claude runs, the preview
  serving a pack import and stamping it, `check.mjs` on the guide's recipe.
- `test/packs/isolation.test.mjs` — the mount, the module paths, the server's `vite` and `ws`.
- `test/packs/api.test.mjs`, `storage-dom.test.mjs` — the API and the tab in jsdom.
- By hand : `test/packs/mock-install.mjs` — the real Claude Code against the mock API and the
  real registry. Not tested : the sandbox's write to `/packs` in the container.

### Invariants

- The store is on no module path of the server or the launcher ; pack code runs on the preview's
  origin or in Claude's sandbox, never on the page's.
- npm never runs a package script at install.
- A pack is visible only once complete : its folder is renamed into place with its record.
- The server follows no link in the store : records and stamps are opened with `O_NOFOLLOW`,
  the stamps written through a new temp file then renamed.
- The server never waits on the store : records and stamps are opened `O_NONBLOCK` (a FIFO with no
  writer would otherwise block the event loop in `open`) and only a regular file of at most
  64 KB (`MAX_JSON_BYTES`) is read. A FIFO, a link, a folder or a bigger file is unreadable : the
  pack is left out of the list, `used()` stamps nothing, removing it answers 404 (as for a missing
  record) ; an unreadable stamps file counts as empty.

</details>
