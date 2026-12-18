> Français : [update.fr.md](update.fr.md)

# `test/core-split/update.test.mjs`

The gateway's update path : a signed release installed into the app-code volume, anything else
refused with nothing written.
Chapter : [README.md](README.md)

## `test/core-split/update.test.mjs`

Unit : `createUpdater` of `gateway/update.mjs` with a fetch serving files by name, releases built by
`buildRelease` from the repo's `server/`, `web/`, `runtime/`, `template/` and signed with an Ed25519
key made at each run — never the real one ; the last test runs the gateway's reverse proxy on a
local port.

### `` update : a signed release is written as <version>/ and `current` points at it — same bytes as the repo ``

A good update must land whole, as the exact files that were released, and be the one the launcher
starts.

<details><summary>Checks, data, limits</summary>

- **Checks** — `status()` says enabled, compatible, nothing installed, offer `0.2.1` with notes `- Ce
  qui change.` and the archive's size ; `install()` gives `{ version: '0.2.1' }` ; `current` holds
  `0.2.1\n` ; `server/server.mjs`, `web/index.html`, `template/toolkit/package.json` are byte-equal to
  the repo's ; the package says 0.2.1 ; no temporary folder is left.
- **Data** — the repo's files ; a key pair made by the test.
- **Limits** — three files compared byte for byte.
</details>

### `update : keeps the previous version for the fallback, removes older ones, refuses the same version again`

The volume must keep the version to fall back on, not fill up, and never install the same or an
older version.

<details><summary>Checks, data, limits</summary>

- **Checks** — after 0.2.1, 0.2.2, 0.2.3 the folder holds `0.2.2`, `0.2.3`, `current` ; 0.2.3 again
  and 0.2.0 are refused `not-newer` ; 0.2.3 stays installed.
- **Data** — three releases built from the repo.
- **Limits** — the code is checked, not the message.
</details>

### `update : a manifest signed by another key is refused, nothing written`

Only a release signed by the studio's key may change the code the studio runs.

<details><summary>Checks, data, limits</summary>

- **Checks** — another key, a manifest edited after signing (`"size": ` → `"size": 1`) and a
  signature `not base64 at all` are each refused `signature` with the volume empty ; with a wrong
  signature `status()` says `error: 'signature'` and offers nothing.
- **Data** — a second key pair ; the manifest edited as text.
- **Limits** — the forgery relies on the text `"size": ` in the manifest.
</details>

### `update : an archive other than the signed one is refused (sha256), nothing written`

An archive swapped on the way must be refused, even when the manifest is genuine.

<details><summary>Checks, data, limits</summary>

- **Checks** — one bit flipped 20 bytes from the end is refused `sha256` ; one extra byte is refused
  `size` ; the volume stays empty.
- **Data** — the signed archive, damaged by the test.
- **Limits** — one place for the flipped bit.
</details>

### `update : an app asking another core is refused before downloading it, nothing written`

An update this engine cannot run must be refused before downloading anything heavy.

<details><summary>Checks, data, limits</summary>

- **Checks** — with core `^2.0.0`, `compatible` is false ; `install()` is refused `core` ; the
  archive's name is not among the fetched files ; the volume is empty.
- **Data** — a fetch that records each URL.
- **Limits** — which small files were fetched is not checked.
</details>

### `update : a truncated archive is refused even when its size and sha256 are the signed ones, nothing written`

Even a release signed for a cut archive must not leave half an app in the volume.

<details><summary>Checks, data, limits</summary>

- **Checks** — a manifest signed for the first half of the archive is refused `archive` and the
  volume is empty.
- **Data** — the archive cut in half, its manifest signed with the test key.
- **Limits** — one cut, at the middle.
</details>

### `update : a signed archive with a path outside the app, or not the signed version, is refused`

Even signed, an archive must not write outside the app's folders, nor bring another version than
announced.

<details><summary>Checks, data, limits</summary>

- **Checks** — four signed archives are each refused `content` with the volume empty : a path
  `web/../../etc/x`, a path `core/launch.mjs`, a package saying 0.2.9 under a 0.2.1 manifest, an
  archive without `server/server.mjs`.
- **Data** — small archives packed by the test.
- **Limits** — the four share one code : which rule refused each is not told apart.
</details>

### `update : no key baked in core → the button is off, nothing fetched`

Without a release key in core, the studio must not offer nor fetch any update.

<details><summary>Checks, data, limits</summary>

- **Checks** — with no public key, `status()` is `{ enabled: false, core: '1.0.0', installed: null }`,
  `install()` is refused `disabled`, nothing is fetched.
- **Data** — a counting fetch.
- **Limits** — none beyond the three values.
</details>

### `gateway : /_gateway/update on the page origin only ; a POST from another origin is refused, nothing written`

Another site open in the browser must not be able to trigger an update.

<details><summary>Checks, data, limits</summary>

- **Checks** — through the real reverse proxy : a POST with `Origin: http://evil.example` and one
  without Origin get 403, the volume stays empty ; a same-origin GET shows offer 0.2.1 ; a POST from
  the page's origin installs `{ version: '0.2.1' }` ; a second one gets 422 `{ error: 'not-newer' }`.
- **Data** — a local app server answering `app`, a gateway state in a temporary folder, a signed
  release.
- **Limits** — a GET from another origin is not tried ; the app server is closed only when the test
  passes.
</details>
