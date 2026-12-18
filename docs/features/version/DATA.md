# Version and Aide — data

Nothing is stored : the version numbers are read again on each load, and the update check's state
lives in the page's memory. What passes : three answers from the studio's own containers, one from
GitHub. The page itself : [README.md](README.md).

## Kept

Nothing. The numbers come from files of the image : `package.json` (`version`, the app) and
`core/VERSION` (core, read by the server and by the gateway).

## In the page's memory

### The check — `state` in `web/version.js`

| Field | Type | Meaning |
|---|---|---|
| `app` | string \| null | the app's version, from `/api/info` |
| `core` | string \| null | core's version, from `/api/info` |
| `gateway` | string \| null | the gateway's version ; ≠ `core` (or none, with a known `core`) shows the warning |
| `fallback` | string \| null | the version that did not start, when the launcher went back |
| `update` | string \| null | the newer version found, shown on the chip |
| `release` | object \| null | the gateway's whole answer, when its release is newer (the chip opens the panel) |
| `checked` | Date \| null | the last check |
| `failed` | boolean | the last check could not reach GitHub |

## Passed

### `GET /api/info` — page → server

```json
{ "version": "0.2.0", "core": "1.0.0", "fallback": null, "dir": "C:\\Users\\me\\anim-studio" }
```

`dir` is the folder the install script wrote to `.env` (`ANIM_STUDIO_DIR`), `null` when unknown.

### `GET /_gateway/version` — page → gateway

```json
{ "version": "1.0.0" }
```

### `GET /_gateway/update` — page → gateway

`{ enabled, core, installed, available, compatible }` when a release list was read ;
`{ enabled, core, installed, error }` when it failed ; `{ enabled: false, core, installed }` with
no release key. `available` is `{ version, core, size, sha256, notes }`. The page reads `enabled`
and `available.version`. Owned by `core-split` (`gateway/update.mjs`).

### `GET api.github.com/repos/meitogi/anim-studio/tags?per_page=100` — browser → GitHub

Only when the gateway's answer has no `available` (or no answer). A list of `{ "name": "v0.2.0", … }` ; the newest `x.y.z`
name wins, pre-releases are ignored. Offline, private or rate-limited : the panel says the check
failed.

### `GET /api/libraries` — page → server

One row per dependency of `template/toolkit/package.json`, as installed, in Aide's order (three, gsap,
pixi.js, lottie-web, d3, then the rest by name, icon sets, fonts last). `homepage` is `''` when the
package names no web address. Read once per server start.

```json
[{ "name": "three", "version": "0.180.0", "license": "MIT", "homepage": "https://threejs.org" }]
```
