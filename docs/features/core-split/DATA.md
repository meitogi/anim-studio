# Core and app : the data

What the split keeps, and what passes between the page, the gateway, the launcher and the GitHub
Release. The page : [README.md](README.md).

## Kept

### The app-code volume

A Docker volume, written by the gateway only (`/app-code`, read-write), read by the app container
(`/opt/anim-studio/apps`, read-only). Created empty at the first `up` ; lives until
`docker compose down -v`.

```
app-code/
  current        the version the gateway installed last, one line : "0.2.1\n"
  0.2.1/         package.json  server/  web/  runtime/  template/
  0.2.0/         the version before, kept for the launcher's fallback
```

| Entry | Type | Meaning |
|---|---|---|
| `current` | text, `x.y.z\n` | written last, by rename : a version folder is complete before it is named |
| `<x.y.z>/` | folder | one app, its `package.json` at that version ; files 0644 |
| `.incoming-<x.y.z>-<hex>/` | folder | an install in progress ; removed on failure and at the next install |

Two versions at most : the gateway removes the others after each install.

### In the images

| File | Image | Meaning |
|---|---|---|
| `/opt/anim-studio/core/VERSION` | core (both containers : `/opt/core/VERSION` in the gateway) | core's semver, one line : `1.0.0` |
| `/opt/anim-studio/core/update.pub` | same | the release key, Ed25519, PEM (SPKI). Absent : the button is off |
| `/opt/anim-studio/toolkit/package.json` | core | the toolkit core installed ; an app whose `template/toolkit/package.json` differs is refused |
| `/opt/anim-studio/package.json` + the four folders | app | the image's own app, the launcher's last resort |

### In the repo

| File | Meaning |
|---|---|
| `core/VERSION` | core's semver |
| `core/inputs.json` | `{ version, sha256 }` : the hash of every core input at that version (`scripts/core-inputs.mjs`) |
| `package.json` `core` | the core range the app needs : `"^1.0.0"` |

## In the page's memory

`web/version.js` keeps `{ app, core, gateway, fallback, update, release, checked, failed }` while
the page is open : `release` is the gateway's answer when it offers a newer app, `fallback` the
version that did not start. `web/update.js` keeps whether a session runs a turn (from
`anim:sessions`) to hold the update until it ends.

## Passed

### The Release (GitHub, assets of `vX.Y.Z`)

| Asset | Shape |
|---|---|
| `app.json` | `{ version, core, size, sha256, notes }` — the bytes that are signed |
| `app.json.sig` | base64 of the 64-byte Ed25519 signature of `app.json`'s bytes |
| `anim-studio-app-<version>.tar.gz` | gzipped ustar : regular files only, sorted, one date, under `package.json server/ web/ runtime/ template/` |

```json
{ "version": "0.2.1", "core": "^1.0.0", "size": 899013, "sha256": "3f0c…", "notes": "- Corrige l'export…" }
```

The gateway reads `https://github.com/meitogi/anim-studio/releases/latest/download/<asset>`
(`ANIM_STUDIO_UPDATE_URL` replaces the base, for a local test release).

### Page ↔ gateway

| Request | Answer |
|---|---|
| `GET /_gateway/update` (page origin) | `{ enabled, core, installed, available?, compatible?, error? }` — `available` is the signed `app.json` |
| `POST /_gateway/update` (page origin, no body) | `200 { version }` once written ; `422 { error }` with `error` one of `disabled download signature manifest core not-newer size sha256 archive content` ; `409 { error: "busy" }` ; `403` from another origin |
| `GET /_gateway/version` | `{ version }` : core's (the gateway is part of core) |

### Page ↔ app server

`GET /api/info` → `{ version, core, fallback, dir }` : the running app, core's version, the app
version that died at start (or `null`), the install folder.

### Launcher → app server

Environment of the server it starts : `ANIM_STUDIO_CORE_DIR` (core's folder, for `VERSION`) and
`ANIM_STUDIO_FALLBACK` (the version that died, or empty). Its log lines, one JSON per line on the
container's output : `app-start`, `app-exit`, `app-switch`, `app-refused`.
