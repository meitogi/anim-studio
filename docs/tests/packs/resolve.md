> Français : [resolve.fr.md](resolve.fr.md)

# `test/packs/resolve.test.mjs`

How an animation's import finds a pack, in the three places that resolve imports.
Chapter : [README.md](README.md)

## `test/packs/resolve.test.mjs`

The build check (`vite build` with `runtime/vite.config.mjs`, in a child process), the preview
(`startPreview` of `server/gallery.mjs` on a local port) and `runtime/check.mjs` (through
`test/preview/check-run.mjs`). The data : a pack `dice` holding `dice-lib` (`FROM-PACK`) and
`own-lib` (`OWN-FROM-PACK`), and animation `a` importing both, with its own copy of `own-lib`
(`OWN-FROM-ANIMATION`).

### `build check : the config Claude runs resolves a pack import, the animation folder first`

The build Claude runs to check its work must find a pack, yet keep a library the animation brought
itself.

<details><summary>Checks, data, limits</summary>

- **Checks** — the built JS holds `FROM-PACK` and `OWN-FROM-ANIMATION`, not `OWN-FROM-PACK` ; an
  animation importing `not-anywhere` fails to build.
- **Data** — the setup above, `ANIM_PACKS_DIR` pointing at the store.
- **Limits** — the failing build accepts any error ; the toolkit's place in the order is not tried.
</details>

### `preview : a pack import is served on the preview origin and stamps the pack’s use`

Aperçu must play an animation that uses a pack, and tell Stockage the pack was used.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/animations/a/main.js` answers 200 with two rewritten imports ; both answer 200,
  one with `FROM-PACK`, the other with `OWN-FROM-ANIMATION` ; `onPackUse` received `dice`.
- **Data** — the setup ; requests sent with host `localhost:26301`.
- **Limits** — relies on the shape of Vite's rewritten import lines ; other origins are not tried.
</details>

### `check.mjs : a pack import resolves after the folder and the toolkit`

The check that runs an animation in Node must find a pack too, or a good animation would be reported
broken.

<details><summary>Checks, data, limits</summary>

- **Checks** — the guide's GSAP recipe plus an import of `dice-lib` (throwing unless it gives
  `FROM-PACK`) exits 0 with output starting `OK` ; with the store absent it exits 1 naming
  `dice-lib`.
- **Data** — the recipe taken from `template/.claude/CLAUDE.md` by `test/preview/check-run.mjs`.
- **Limits** — « after the toolkit » is in the name : no package present in both toolkit and store is
  tried.
</details>
