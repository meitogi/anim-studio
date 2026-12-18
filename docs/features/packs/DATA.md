# Packs — data

What a pack keeps (its folder in the store) and what passes (the command's output, two HTTP
routes). The page itself : [README.md](README.md).

## Kept

### A pack — `/packs/<pack>/` (the `packs` volume)

| | |
|---|---|
| Written by | `run()` in `runtime/anim-pack.mjs` (Claude's command), in `.<pack>-<pid>/`, then renamed |
| Holds | `package.json` (the pinned packages), `node_modules/`, `pack.json` (the record) |
| Last use | rewritten by `used()` in `server/packs.mjs` when the preview resolves from it |
| Lifetime | until « Retirer » in Stockage, or the volume is removed |

### The record — `/packs/<pack>/pack.json`

| Field | Type | Meaning |
|---|---|---|
| `name` | string | the pack's name, its folder's name |
| `packages` | object | package → exact version, as the catalogue pinned them |
| `installedAt` | ISO date | when the command finished |
| `size` | number | bytes on disk, measured after the install |
| `files` | number | files on disk |
| `lastUse` | ISO date | the preview's last import from it ; `installedAt` at first |

```json
{ "name": "rapier", "packages": { "@dimforge/rapier3d-compat": "0.21.0", "@dimforge/rapier2d-compat": "0.21.0" },
  "installedAt": "2026-12-18T10:00:00.000Z", "size": 27100000, "files": 31, "lastUse": "2026-12-18T10:04:12.000Z" }
```

### The catalogue — `runtime/packs.json` (in the app, read-only)

`packs.<name>` : `label` (the screen's name), `for` (when to use it), `packages` (name → exact
version).

## Passed

### `GET /api/packs` (page origin)

`{ packs: [{ name, label, size, files, installedAt, lastUse, packages, usedBy, propose }] }` —
`usedBy` : the animations whose sources import one of its packages ; `propose` : unused 30 days
and over 20 MB. Proposed packs first, biggest first, then by name.

### `DELETE /api/packs/<name>` (page origin, refused to a page)

`200 { removed, size, usedBy }` ; `404 { error: 'not-installed' }` ; `403` from another origin
or from a page (`X-Anim-Page`).

### The command's output

`Installed <pack> : <pkg>@<version>, … (N MB).` ; `… is in the toolkit (/node_modules) : nothing
to install.` ; `… is already installed (N MB).` ; exit 1 on an npm failure or no store, 2 on an
unknown pack.
