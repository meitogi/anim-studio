# Galerie — data

What the Galerie reads (the animations' folders), what the browser keeps (the stills, the sort),
and the routes and messages it uses. The page itself : [README.md](README.md).

## Kept

### An animation — `work/animations/<name>/`

Written by Claude (or by hand) ; read here at each request, never written. Listed only when it
holds an `index.html` and its name does not start with `.`.

| What the list reads | Where |
|---|---|
| `title` | the `<title>` in the first 16 KB of `index.html`, entities decoded ; `''` when none |
| `duration`, `fps` | `meta.json`, kept when above 0 (as numbers) ; a broken file is ignored |
| `credits` | whether `CREDITS.md` exists |
| `mtime` | the newest file at the top of the folder (sub-folders do not count) |

Deleting a card erases the whole folder (`DELETE /api/files?path=animations/<name>`).

### A still — IndexedDB `anim-studio-thumbs`, store `thumbs`

| Field | Type | Meaning |
|---|---|---|
| (store key) | string | the animation's name |
| `key` | string | `<name>@<mtime>` : the date the still was taken for |
| `blob` | Blob | WebP, 480 px wide at most |
| `width`, `height` | number | the animation's own size (gives the card's format) |

Written by `store()` in `web/thumbs.js` ; any failure means no cache. Records of deleted
animations stay until the browser clears the site's data.

### In the browser — `localStorage`

| Key | Value |
|---|---|
| `anim-studio.gallerySort` | `'name'`, or absent / `'recent'` for newest first |
| `anim-studio.onlyProject.gallery` | the project box, kept by `web/projects.js` |

## Passed

### `GET /api/animations` and `GET /api/references`

The page's Origin is checked (403), GET only (405).

```json
[{ "name": "ouverture-3d", "title": "Ouverture 3D", "mtime": 1765000000000, "credits": true, "duration": 5, "fps": 30 }]
```

`/api/references` answers the video names of `work/reference/` (`.mp4`, `.webm`, `.mov`,
`.m4v`), for Aperçu's background.

### Files — `server/files.mjs`

| Request | Answer |
|---|---|
| `POST /api/files/upload?dir=uploads&name=<name>&unique=1` (« + Ajouter des fichiers ») | 201 `{ path, size }` ; anything else counts as « Pas envoyé » |
| `DELETE /api/files?path=animations/<name>` (delete) | 200 `{ deleted }` ; 404 `not-found` (shown as is) ; 403 when the path may not be deleted |

### The hidden frame — `postMessage`, page ↔ preview origin

| Direction | Message | When |
|---|---|---|
| frame → page | `{ type: 'anim:ready', duration, fps, width, height, … }` | the animation registered (20 s at most) |
| page → frame | `{ type: 'anim:seek', t, id }` | at the poster time |
| frame → page | `{ type: 'anim:frame', t, id, bitmap }` (an `ImageBitmap`, 10 s at most) | then the frame is removed |
