# Packs — data

What a pack keeps (its folder in the store) and what passes (the command's output, two HTTP
routes). The page itself : [README.md](README.md).

## Kept

### A pack — `/packs/<pack>/` (the `packs` volume)

| | |
|---|---|
| Written by | `run()` in `runtime/anim-pack.mjs` (Claude's command), in `.<pack>-<pid>/`, then renamed |
| Holds | `package.json` (the pinned packages), `node_modules/`, `pack.json` (the record) |
| Lifetime | until « Retirer » in Stockage, or the volume is removed |

### The record — `/packs/<pack>/pack.json`

| Field | Type | Meaning |
|---|---|---|
| `name` | string | the pack's name, its folder's name |
| `packages` | object | package → exact version, as the catalogue pinned them |
| `installedAt` | ISO date | when the command finished |
| `size` | number | bytes on disk, measured after the install |
| `files` | number | files on disk |
| `lastUse` | ISO date | `installedAt` : the newer date is the stamps file's |

The record is read with `O_NOFOLLOW | O_NONBLOCK`, and only if it is a regular file of at most
64 KB (a real one is under 4 KB). A FIFO, a link, a folder or a bigger file : the pack is
unreadable, as if it had no record. The stamps file has the same limits.

```json
{ "name": "rapier", "packages": { "@dimforge/rapier3d-compat": "0.21.0", "@dimforge/rapier2d-compat": "0.21.0" },
  "installedAt": "2026-12-18T10:00:00.000Z", "size": 27100000, "files": 31, "lastUse": "2026-12-18T10:00:00.000Z" }
```

### The last-use stamps — `/packs/.last-use.json`

| | |
|---|---|
| Written by | `used()` in `server/packs.mjs`, when the preview resolves an import from a pack, at most once a minute per pack ; through `.last-use.json.tmp` created new (`O_EXCL`, `O_NOFOLLOW`) then renamed |
| Shape | `{ "<pack>": "<ISO date>" }` ; a pack's entry goes with « Retirer » |
| Read | without following a link ; entries that are not a pack name with a date are dropped |

### The catalogue — `runtime/packs.json` (in the app, read-only)

`packs.<name>` : `label` (the screen's name), `for` (when to use it), `packages` (name → exact
version).

## Passed

### `GET /api/packs` (page origin)

`{ packs: [{ name, label, size, files, installedAt, lastUse, packages, usedBy, propose }], fixed: [{ name, label, size, what, from }] }` —
`lastUse` : the newest of the stamp and the record ; `usedBy` : the animations whose sources
import one of its packages (the catalogue's) ; `propose` : unused 30 days
and over 20 MB. Proposed packs first, biggest first, then by name.

`fixed` : what the studio ships and cannot remove, in this order, sizes in bytes on disk (files
summed, links not followed), measured once per server start (`fixedSizes()`, started by
`server.mjs` ; the first answer waits for it, ~3 s on a real install) ; a part none of whose
paths exists is left out. `from` : where it was measured.

| `name` | `label` | Measured in |
|---|---|---|
| `app` | `anim-studio <version>` | the running app's `server/`, `web/`, `template/`, `runtime/`, `package.json` |
| `claude-code` | `Claude Code` | `node_modules` beside core (`dirname(ANIM_STUDIO_CORE_DIR)`) : Claude Code, the Agent SDK, the server's modules |
| `toolkit` | `Boîte à outils` | `TOOLKIT_DIR` (`/node_modules`) |
| `ffmpeg` | `ffmpeg` | `/usr/local/bin/ff{mpeg,probe}`, `/usr/local/lib/lib{av,sw,postproc}*` |

### `DELETE /api/packs/<name>` (page origin, refused to a page)

`200 { removed, size, usedBy }` ; `404 { error: 'not-installed' }` ; `403` from another origin
or from a page (`X-Anim-Page`).

### The command's output

`Installed <pack> : <pkg>@<version>, … (N MB).` ; `… is in the toolkit (/node_modules) : nothing
to install.` ; `… is already installed (N MB).` ; exit 1 on an npm failure or no store, 2 on an
unknown pack.
