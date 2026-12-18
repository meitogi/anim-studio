# Pages — data

What a page keeps (its folder), and what passes : the page file API on the preview origin, the
bridge's messages, the studio routes it relays. The page itself : [README.md](README.md).

## Kept

### A page — `work/pages/<name>/`

| | |
|---|---|
| `index.html` | the page ; a folder without it is not listed ; its `<title>` (first 64 KB) is the page's title, else the folder name |
| Other files | whatever the page writes, raw bytes ; `writeFile()` of an object writes tab-indented JSON |
| Written by | Claude ; the page through `writeOwn()` (`.<file>.<12 hex>.part`, then renamed) or the bridge |
| Lifetime | until deleted ; the API never deletes the folder itself |

The sample `pages/exemple/` is copied from the image like the rest of `template/` : a copy you
changed is kept, the new one goes to `work/.anim-studio/new/`. It keeps its notes in
`notes.json`, an array of strings.

## Passed

### `GET /api/pages` — studio origin

200 `[{ name, title, mtime }]`, newest first (`mtime` : the newest file at the top of the
folder) ; 403 foreign Origin, 405 not GET.

### The page file API — preview origin, `/_pages/<name>/…`

| Request | Answer |
|---|---|
| `GET /_pages/<name>/files/<path>` | the file (`application/octet-stream`), or for a folder `{ dir, entries: [{ name, kind, size, mtime }] }`, folders first |
| `PUT /_pages/<name>/files/<path>` (body : the bytes) | 200 `{ path, size }` ; 413 over 16 MiB ; 409 a folder (or file) has that name |
| `DELETE /_pages/<name>/files/<path>` | 200 `{ deleted }` ; 400 for the folder itself |
| `GET /_pages/<name>/work/<path>` | the same reads over all of `/work` ; other methods 405 `read-only` |

Refusals are `{ error }` : 400 `bad path`, `invalid page name`, `a file path is needed` ; 403
`origin refused`, `outside the page folder`, `symbolic link refused` ; 404 `no such page`, `not
found`, `not a file` ; 405 `GET, PUT or DELETE` ; 409 ; 413 `too large (16 MB at most)` ; 500 `failed`.

### The bridge — `postMessage`, page ↔ studio page

| Direction | Message |
|---|---|
| page → studio | `{ type: 'pages:call', id, fn, args }` |
| studio → page | `{ type: 'pages:result', id, ok: true, value }` or `{ type: 'pages:result', id, ok: false, error }` |

A page on the first runtime may also send `{ type: 'pages:open-animation', name }` and
`{ type: 'pages:insert', text }`, still accepted. Taken only from a page frame (`iframe.page-frame[data-page]`) on the preview origin ; an unknown
`fn` answers « fonction inconnue : … ». A cancelled confirmation answers « La personne a annulé. ».

```json
{ "type": "pages:call", "id": 4, "fn": "writeWork", "args": ["uploads/liste.csv", "nom;durée\n", {}] }
```

### What the bridge relays — studio `/api/`, with `X-Anim-Page: <name>`

Reads : animations, references, files, plans, sessions, projects, pages, `/api/info`. Writes : a
text file or an upload in `work/`, an animation's Réglages, deletions (after your OK), projects
(create, delete, move a session, tag). Exports go through the studio's own queue. Every write
first meets `pageRefusal()` : 403 `{ error: 'page-refused', message }` in French when refused.
