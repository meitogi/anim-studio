# Export — data

What the export keeps (one file per video) and what it passes (a job in the page, messages to the
hidden frame, one upload). The page itself : [README.md](README.md).

## Kept

### The video — `work/exports/<name>.<mp4|webm>`

| | |
|---|---|
| Written by | `saveExport()` in `server/gallery.mjs`, streamed to `.<name>.part`, then renamed |
| Name | `fileName()` in `web/export.js` : the animation's name, `-flou4` / `-flou8` / `-flou32` with motion blur, `-2`, `-3`… when taken |
| Lifetime | until the user deletes it (Fichiers) |
| Size limit | 8 GiB |

Nothing else is stored : no list of past exports, no setting. The export bar's choices are read
from the screen each time.

## In the page's memory

### A job — `add()` in `web/queue.js`

| Field | Type | Meaning |
|---|---|---|
| `name` | string | the animation's folder in `work/animations/` |
| `format` | `'mp4'` \| `'webm'` | the container and codec |
| `fps` | number \| undefined | the video's frame rate ; absent = the animation's own |
| `blur` | `0` \| `4` \| `8` \| `32` | sub-frames per video frame (0 = no motion blur) |
| `values` | object | the Réglages values on screen when « Exporter » was clicked |
| `fill` | string \| null | the colour under transparent pixels (MP4 only) ; null keeps alpha |
| `toDisk` | boolean | « Exporter et télécharger » : download instead of saving in `work/` |
| `state` | `waiting` \| `running` \| `done` \| `error` \| `cancelled` | where it is |
| `progress` | 0 to 1 | frames encoded / frames to encode |
| `file`, `text`, `href` | string | its file name, its result line, its download link |

```json
{ "name": "logo-reveal", "format": "webm", "fps": 60, "blur": 8, "values": { "speed": 1.5 }, "fill": null, "toDisk": false }
```

## Passed

### The hidden frame — `postMessage`, page ↔ preview origin

| Direction | Message | When |
|---|---|---|
| frame → page | `{ type: 'anim:ready', duration, fps, width, height, params, values }` | the animation registered |
| page → frame | `{ type: 'anim:params', values }` → `{ type: 'anim:info', … }` | the job has Réglages values |
| page → frame | `{ type: 'anim:seek', t, id }` | each instant of the video |
| frame → page | `{ type: 'anim:frame', t, id, bitmap }` (an `ImageBitmap`, transferred) | the picture at `t` |
| frame → page | `{ type: 'anim:error', message, id? }` | the animation failed ; the job fails |

### The upload — `POST /api/exports/<file>`

| | |
|---|---|
| Request | the video as the body ; `content-type` `video/mp4` or `video/webm`, matching the extension |
| 200 | `{ "path": "exports/logo-reveal-flou8.webm", "size": 4182233 }` — the name actually used |
| 415 / 413 / 400 | wrong type / over 8 GiB / upload broken (the page keeps the video downloadable) |
