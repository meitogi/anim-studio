> Français : [archive.fr.md](archive.fr.md)

# `test/core-split/archive.test.mjs`

The version rules core and the app share, the tar format of an update, and what an app archive holds.
Chapter : [README.md](README.md)

## `test/core-split/archive.test.mjs`

Unit : `core/semver.mjs`, `core/tar.mjs`, and `collectApp` / `notesFor` of `scripts/app-archive.mjs`
on the repo's own files.

### `semver : ^ keeps the major (the minor under 1.0), an exact range one version, anything else refused`

An app asking a core it cannot run on must be refused, and one that fits must not be.

<details><summary>Checks, data, limits</summary>

- **Checks** — `satisfies` is true for `1.0.0`/`1.4.2` against `^1.0.0`, `0.2.5` against `^0.2.0`,
  `1.0.0` against `1.0.0` ; false for `2.0.0` and `0.9.9` against `^1.0.0`, `1.0.0` against
  `^1.2.0`, `0.3.0` against `^0.2.0`, `1.0.1` against `1.0.0`, `>=1.0.0`, a missing range or
  version ; `0.10.0` compares above `0.9.9` ; `v1.0.0` does not parse.
- **Data** — inline version strings.
- **Limits** — pre-release and build suffixes (`-rc.1`, `+x`) are not tried.
</details>

### `tar : what is packed comes back byte for byte ; the same files give the same bytes`

An update must unpack exactly what was packed, and the same files must give the same archive, so its
signed hash is stable.

<details><summary>Checks, data, limits</summary>

- **Checks** — packing the files in two orders gives the same bytes ; unpacking lists `package.json`,
  `server/empty.mjs`, the long path, `web/app.js`, in that order, each with its exact bytes.
- **Data** — four inline files, one empty, one at a path over 100 characters, one of 1 300 bytes ;
  a fixed `mtime`.
- **Limits** — no folder, link or non-ASCII name packed.
</details>

### `tar : a link, a cut archive or a bad header is refused`

A crafted archive must never write a link or a half file into the app's folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — an entry of type `2` (symbolic link) with a fixed checksum throws `entry type "2"
  refused` ; 600 bytes of the tar throw `cut short` ; a changed first byte throws `checksum` ; a gzip
  cut by 10 bytes throws.
- **Data** — one packed file `web/a.js`, then damaged by the test.
- **Limits** — the hard link (type `1`) is not tried ; the cut gzip accepts any error.
</details>

### `app-archive : the four app folders and package.json, nothing else ; notes from the CHANGELOG section`

An update must never carry core or the gateway, and its notes must be the CHANGELOG lines of its own
version.

<details><summary>Checks, data, limits</summary>

- **Checks** — the top-level names of `collectApp()` are exactly `APP_PARTS` (`package.json`,
  `server`, `web`, `runtime`, `template`) ; `server/server.mjs` is in it ; nothing under `core/` or
  `gateway/` ; `notesFor` gives `- Une ligne.\n- Une autre.` for `0.2.1` and `''` for an absent
  version.
- **Data** — the repo's files ; an inline CHANGELOG with two sections.
- **Limits** — the names are compared with the constant `APP_PARTS` itself : a folder wrongly added
  to the constant would pass.
</details>
