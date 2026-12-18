> Français : [check-slow-build.fr.md](check-slow-build.fr.md)

# `test/preview/check-slow-build.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/check-slow-build.test.mjs`

Child process : `runtime/check.mjs` on the guide's recipe made async, through `test/preview/check-run.mjs` ; about 10 s, alone in its file.

### `check : an async build returning a GSAP timeline fails with the reason, not a silent wait`

An async `build()` used to leave Aperçu waiting forever ; the check must fail with the reason so Claude can fix it.

<details><summary>Checks, data, limits</summary>

- **Checks** — exit code 1 ; the output starts with « ÉCHEC : build() n'a pas rendu la main en 10 s ».
- **Data** — the recipe of `template/.claude/CLAUDE.md` with `function build(v)` turned into `async function build(v)`.
- **Limits** — only that rewrite is tried : an async arrow or method is not ; the 10 s wait itself is not measured.
</details>
