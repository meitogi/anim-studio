> Français : [update-download.fr.md](update-download.fr.md)

# `test/core-split/update-download.test.mjs`

The measure of what an update downloads, release after release.
Chapter : [README.md](README.md)

## `test/core-split/update-download.test.mjs`

Unit : `releases` and `compare` of `tools/measure/update-download.mjs`, the two parts of the measure
that need no registry.

### `releases : only x.y.z tags, in release order`

The measure must compare real releases in their order, not `latest` or a commit tag.

<details><summary>Checks, data, limits</summary>

- **Checks** — `latest`, `0.1.10`, `sha-967f6f2`, `0.1.2`, `0.2.0`, `0.1.4` give `0.1.2`, `0.1.4`,
  `0.1.10`, `0.2.0`.
- **Data** — an inline tag list.
- **Limits** — no pre-release tag (`0.2.0-rc.1`) tried.
</details>

### `compare : an update downloads the layers the previous release did not have`

The download size reported for an update must count only the layers a person does not have yet.

<details><summary>Checks, data, limits</summary>

- **Checks** — over layers of 90, 227 and 1 with only the first already present, the result is
  `{ total: 318, fresh: 228 }` and the `kept` flags are `[true, false, false]`.
- **Data** — three inline layers ; the previous release had `sha256:base` and `sha256:deps`, the
  new one keeps the first and has a rebuilt `sha256:deps-rebuilt`.
- **Limits** — three layers ; sizes are plain numbers.
</details>

### `compare : a first release downloads everything`

With no earlier release, everything must count as downloaded.

<details><summary>Checks, data, limits</summary>

- **Checks** — one layer of 5 against nothing gives `{ total: 5, fresh: 5 }`.
- **Data** — one inline layer.
- **Limits** — the `kept` flag is not checked here.
</details>
