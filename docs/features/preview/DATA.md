# Aperçu — data

What Aperçu keeps (the saved Réglages, each tab's place), and what passes between the page, the
animation's frame and the server. The page itself : [README.md](README.md).

## Kept

### The saved Réglages — `work/animations/<nom>/params.json`

| | |
|---|---|
| Written by | `save()` in `server/params.mjs` : tab-indented JSON to `.params-<12 hex>.part`, then renamed over `params.json` |
| Read by | the runtime at the animation's start (`./params.json`, `{}` when missing) ; Claude |
| Content | one value per setting id : string, finite number or boolean ; ids are not checked by the server, the runtime drops what does not fit |
| Lifetime | until the next « Enregistrer », or the animation's folder is deleted |

```json
{ "titre": "Bonjour", "duree": 1.5, "actif": true }
```

### In the browser — `localStorage`

| Key | Value |
|---|---|
| `anim-studio.paramsFolded` | `'1'` Réglages folded, `'0'` open |
| `anim-studio.tabs` (layout's) | each animation tab's `state` : `{ t, paused, background, reference, aspect, asVideo, values, saved }` — unsaved values survive a reload |

## In the page's memory

`web/preview.js` keeps, for the tab on screen, `info` (`duration`, `fps`, `width`, `height`,
`background`), `params` (the definitions), `values` (on screen : what an export takes) and `saved` ;
the other tabs' frames wait in `held`, paused.

## Passed

### The frame — `postMessage`, page ↔ preview origin (the page's port + 1)

| Direction | Message | When |
|---|---|---|
| frame → page | `{ type: 'anim:ready', duration, fps, width, height, background, params, values }` | the animation built |
| frame → page | `{ type: 'anim:time', t }` | every 100 ms while the time changes |
| page → frame | `{ type: 'anim:play', t? }` / `{ type: 'anim:pause' }` | play, pause, replay |
| page → frame | `{ type: 'anim:seek', t, id }` → `{ type: 'anim:frame', t, id, bitmap }` | an instant, and its picture (10 s at most) |
| page → frame | `{ type: 'anim:params', values }` → `{ type: 'anim:info', … }` or `{ type: 'anim:error', message }` | a Réglages change |
| frame → page | `{ type: 'anim:error', message, t?, id? }` | the build or one picture failed |

### The save — `PUT /api/animations/<nom>/params`

| | |
|---|---|
| Request | `content-type: application/json`, a JSON object of scalars, 64 KiB at most ; the page's Origin |
| 200 | `{ "path": "animations/<nom>/params.json" }` |
| 400 | `invalid name`, `bad json`, `values must be strings, numbers or booleans` |
| 403 / 404 / 405 / 413 / 415 | foreign Origin or Host (or a page refused) / no such animation / not PUT / too large / not JSON |

### The preview origin

GET and HEAD only (the pages' file API aside) ; 403 for a Host that is not the loopback, 404 for
any `..` or `/api/` ; the animation gets a content security policy that lets it load only from
that origin.
