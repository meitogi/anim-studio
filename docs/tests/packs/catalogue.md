> Français : [catalogue.fr.md](catalogue.fr.md)

# `test/packs/catalogue.test.mjs`

The pack catalogue, `runtime/packs.json`, against the toolkit and core.
Chapter : [README.md](README.md)

## `test/packs/catalogue.test.mjs`

Unit : `loadCatalogue`, `isBundled`, `PACK_NAME` of `runtime/packs.mjs` on the real catalogue,
`template/toolkit/package.json`, and `coreInputs` of `scripts/core-inputs.mjs`.

### `catalogue : eight packs, valid names, exact versions, a label and a use each, no package twice`

Claude installs only from this list : every pack must be named, described and pinned to one exact
version.

<details><summary>Checks, data, limits</summary>

- **Checks** — the packs are exactly `dotlottie`, `gl-transitions`, `icons`, `lottie`, `noto`,
  `pixi`, `rapier`, `rive` ; each name matches `PACK_NAME`, has a `label` and a `for` ; each version
  is `x.y.z` ; no package is in two packs.
- **Data** — the real `runtime/packs.json`.
- **Limits** — the versions are not checked against the npm registry.
</details>

### `catalogue : the five groups are bundled today, at the toolkit versions ; the three additions are not`

A pack the toolkit already ships must say so at the same version, or Claude would install a
duplicate.

<details><summary>Checks, data, limits</summary>

- **Checks** — `pixi`, `icons`, `noto`, `lottie`, `gl-transitions` hold their listed packages at the
  toolkit's versions and are bundled ; `dotlottie` (`@lottiefiles/dotlottie-web` 0.84.0), `rapier`
  (two `@dimforge` packages 0.21.0) and `rive` (`@rive-app/canvas` 2.61.0) are not.
- **Data** — the catalogue and the toolkit's `package.json` ; the group lists written in the test.
- **Limits** — a new bundled pack not written in the test's lists goes unnoticed.
</details>

### `catalogue : outside the core inputs (a new pack is an app update, not a core one)`

Adding a pack must stay an app update, never one that needs a new engine.

<details><summary>Checks, data, limits</summary>

- **Checks** — no path of `coreInputs()` starts with `runtime/`.
- **Data** — the live list of core inputs.
- **Limits** — a prefix check : the catalogue moved out of `runtime/` would escape it.
</details>
