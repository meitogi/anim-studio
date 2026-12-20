> Français : [check.fr.md](check.fr.md)

# `test/preview/check.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/check.test.mjs`

Child process : `runtime/check.mjs` with the real gsap, on the guide's own recipe and on variants of it, through `test/preview/check-run.mjs` (a temporary folder inside the repo).

### `check : the guide's GSAP recipe starts, and is placed at five times`

The guide tells Claude to copy this recipe ; if the recipe itself fails the check, every new animation starts broken.

<details><summary>Checks, data, limits</summary>

- **Checks** — exit code 0 ; the output starts with `OK : <n> s, 30 i/s, 1920×1080, <n> réglages ; prête, et placée sans erreur`.
- **Data** — the first `html` block of `template/.claude/CLAUDE.md` holding `register({ params, build`.
- **Limits** — only the success line is read ; the five times are not listed.
</details>

### `check : an error in the drawing at some time is reported with that time`

A drawing that breaks halfway would show a frozen Aperçu ; the check must catch it before « Animation prête ».

<details><summary>Checks, data, limits</summary>

- **Checks** — exit code 1 ; the whole output is `ÉCHEC : à 0.7 s : trait cassé`, the first time at which the drawing throws.
- **Data** — the recipe with `if (s.text > 0.5) throw new Error('trait cassé')` before its `clearRect`.
- **Limits** — the time is the recipe's own (0.7 s) : a recipe with another duration moves it.
</details>

### `check : a missing register() is said`

Without `register()` the page waits forever ; the check must say so plainly, in the words Claude reads.

<details><summary>Checks, data, limits</summary>

- **Checks** — exit code 1 ; the output holds « ne dit jamais qu'elle est prête en 1.5 s ».
- **Data** — the recipe with its `register({ params, build` line removed ; `ANIM_CHECK_READY_MS=1500`.
- **Limits** — the default 15 s wait is not run.
</details>

### `check : a WebGL animation whose library makes elements with createElementNS (three.js) is « not checkable », not a failure`

3D animations cannot be checked here ; the check must say « not checkable » rather than fail, and leave no file behind.

<details><summary>Checks, data, limits</summary>

- **Checks** — exit code 2 ; the output starts with « NON VÉRIFIABLE ICI : l'animation utilise webgl2 » ; the animation's folder holds only `index.html`.
- **Data** — the recipe with a `createElementNS(…, 'canvas').getContext('webgl2')` line, as three.js does.
- **Limits** — no three.js is loaded ; a `webgl` (version 1) context is not tried.
</details>
