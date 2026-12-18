> Français : [release.fr.md](release.fr.md)

# `test/core-split/release.test.mjs`

How core and the app ship : the Dockerfile's targets, the app-code volume, the CI workflow.
Chapter : [README.md](README.md)

## `test/core-split/release.test.mjs`

Text checks of `Dockerfile`, `compose.yaml`, `compose.release.yaml`, `gateway/Dockerfile` and
`.github/workflows/image.yml`, and a unit test of `compareLayers` in `scripts/core-layers.mjs`.

### `Dockerfile : target core runs the launcher ; the app is core by digest plus one --link layer of the app`

An app release must reuse core's layers as they are, so an update downloads only the app.

<details><summary>Checks, data, limits</summary>

- **Checks** — lines `ARG CORE=core`, `FROM node:26-slim AS core`, `CMD ["node",
  "/opt/anim-studio/core/launch.mjs"]` ; the app target is exactly `FROM ${CORE} AS app` and
  `COPY --link --from=app-files /out/ /opt/anim-studio/` ; `COPY --link --from=` for deps, ffmpeg,
  toolkit, extras ; `touch -h -d "@$FIXED_TIME"` five times ; npm's hidden lockfile removed.
- **Data** — the repo's Dockerfile.
- **Limits** — text only, the image is not built ; five occurrences counted, not what each touches.
</details>

### `compose : the app-code volume, read-write in the gateway, read-only in app, at the launcher's folder`

Only the gateway may write an update ; the app container, where Claude runs, must only read it.

<details><summary>Checks, data, limits</summary>

- **Checks** — in both compose files the gateway mounts `app-code:/app-code`, the app mounts
  `app-code:/opt/anim-studio/apps:ro`, and `app-code` is declared ; the release file tags the
  gateway with `${ANIM_STUDIO_CORE_VERSION:-latest}` ; `gateway/Dockerfile` creates `/app-code` owned
  by `node`.
- **Data** — the repo's compose files and gateway Dockerfile.
- **Limits** — the services are cut out by searching text, not by parsing YAML.
</details>

### `image.yml : core built only when its version is missing, the app on it by digest, core layers checked, archive signed`

The CI must not rebuild core for an app release, and must sign the archive the update panel offers.

<details><summary>Checks, data, limits</summary>

- **Checks** — the workflow runs `node scripts/core-inputs.mjs`, inspects `"$ref"`, builds `target:
  core` only `if: steps.published.outputs.core != 'true'`, builds `target: app` with
  `CORE=${{ steps.core.outputs.ref }}`, runs `scripts/core-layers.mjs` on it, reads
  `UPDATE_SIGNING_KEY`, creates a draft release, tags with `core_version`.
- **Data** — `.github/workflows/image.yml`.
- **Limits** — text only, the workflow is never run.
</details>

### `core-layers : core kept on every platform passes ; a moved layer, a missing platform or no app layer fails`

The CI's last check must catch an app image that rebuilt a core layer, or misses a platform.

<details><summary>Checks, data, limits</summary>

- **Checks** — app layers on top of core's on both platforms give `[]` ; a changed layer gives
  `linux/amd64 : layer 2 of 2 differs (a2 → z)` ; no arm64 app gives `linux/arm64 : no app image` ;
  an app equal to core gives `linux/amd64 : no app layer on top of core` ; nothing at all gives
  `core : no platform found`.
- **Data** — short inline layer names (`a1`, `b2`…).
- **Limits** — two platforms ; the layers are names, not digests read from a registry.
</details>
