> Français : [record.fr.md](record.fr.md)

# `test/packs/record.test.mjs`

What the server does with a pack record or stamps file it cannot safely read.
Chapter : [README.md](README.md)

## `test/packs/record.test.mjs`

Unit and the real server, in a child process : a FIFO with no writer
blocks whoever opens it, so the test gives the child 4 s and kills it rather than hang. The store :
a good pack `good` written with `test/packs/store.mjs`, plus the odd file under test. Every test
has a `{ timeout }` and its temp folder, FIFO included, is removed at the end.

### `a FIFO as pack.json : the pack is left out, other routes still answer, used() stamps nothing`

A pack folder Claude turns into a trap must not freeze the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GET /api/packs` answers 200 with only `good` ; another route (`/packs/good/pack.json`)
  answers 404 ; `DELETE /api/packs/fifo` answers `{ error: 'not-installed' }` and removes nothing ;
  `used('fifo')` returns and writes no stamps file.
- **Data** — `fifo` : a pack whose `pack.json` is replaced by `mkfifo`.
- **Limits** — on the old reader the first request never answers (shown by the 4 s bound) ; the
  event loop is proven free only through the second route answering.
</details>

### `a FIFO as .last-use.json : the list answers with the record’s date, used() replaces it by a regular file`

The same trap on the shared stamps file must not stop the list nor the preview's stamps.

<details><summary>Checks, data, limits</summary>

- **Checks** — the list answers with `good` whose last use is its install date ; after `used('good')`
  the stamps file is a regular file holding `{ good: '2026-12-18T12:00:00.000Z' }`.
- **Data** — the store with `.last-use.json` as a FIFO ; clock fixed in the child.
- **Limits** — only the list and `used()` are tried, not the DELETE route.
</details>

### `pack.json a link to a valid record, or a folder : the pack is unreadable`

A link or a folder is no record, even when the link points to a valid one.

<details><summary>Checks, data, limits</summary>

- **Checks** — `readRecord` gives null for both ; `installedPacks` holds only `good`.
- **Data** — `link` : `pack.json` linking to a valid record outside the store ; `folder` : `pack.json`
  is a folder.
- **Limits** — these two cases were already refused before the FIFO fix (`O_NOFOLLOW`, `JSON.parse`
  of a folder's read error) : the test keeps them so.
</details>

### `a record over the cap is unreadable, one at the cap is read`

A record has a size limit (64 KB, `MAX_JSON_BYTES`), so a huge file is never read whole.

<details><summary>Checks, data, limits</summary>

- **Checks** — a valid record of exactly 64 KB is read ; at 64 KB + 1, and at 1 MB, it is null ; a
  sparse 2 GB file gives null in under a second.
- **Data** — the `good` record padded with a `pad` string to the size.
- **Limits** — the 2 GB case would also be null on the old reader (too long a string) : the size
  cases are what tell the readers apart.
</details>
