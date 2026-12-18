> Français : [compose-release.fr.md](compose-release.fr.md)

# `test/version/compose-release.test.mjs`

The release compose file people install must stay the dev one, only pulling images instead of building them. Chapter : [README.md](README.md)

## `test/version/compose-release.test.mjs`

Text check : `compose.release.yaml`, `compose.yaml` and `.github/workflows/image.yml` read as text.

### `compose.release.yaml : the dev compose.yaml line for line, images instead of builds`

A security setting added to the dev stack but forgotten in the release would ship to every user without it.

<details><summary>Checks, data, limits</summary>

- **Checks** — both files reduced to their meaningful lines (comments and blanks dropped ; each `image:` of the release and each `build:` of the dev file dropped with what is nested under it) are equal, line for line.
- **Data** — the two compose files at the repo root.
- **Limits** — what sits under `build:` or `image:` is never compared ; a `#` inside a value is cut as a comment.
</details>

### `compose.release.yaml : pulls the published images, builds nothing`

An install must download the published images, never try to build from sources the user does not have.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `build:`, no `additional_contexts` ; the images are, in order, `ghcr.io/meitogi/anim-studio-gateway:${ANIM_STUDIO_CORE_VERSION:-latest}` and `ghcr.io/meitogi/anim-studio:${ANIM_STUDIO_VERSION:-latest}` ; the publish workflow names `anim-studio`, `anim-studio-gateway` and `build-contexts: repo=.`.
- **Data** — `compose.release.yaml`, `.github/workflows/image.yml`.
- **Limits** — the workflow is matched by regex on raw text, not parsed : the same words in a comment would pass.
</details>

### `the drift check sees a drift`

Proves the line-for-line comparison above can fail at all, so its green means something.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `"seccomp=./seccomp.json", ` removed from the release text, the two reduced files are no longer equal.
- **Data** — an in-memory copy of `compose.release.yaml`, changed once.
- **Limits** — one kind of drift, one line.
</details>
