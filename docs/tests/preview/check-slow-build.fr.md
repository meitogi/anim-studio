> English : [check-slow-build.md](check-slow-build.md)

# `test/preview/check-slow-build.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/check-slow-build.test.mjs`

Processus fils : `runtime/check.mjs` sur la recette du guide rendue asynchrone, par `test/preview/check-run.mjs` ; environ 10 s, seule dans son fichier.

### `check : an async build returning a GSAP timeline fails with the reason, not a silent wait`

Un `build()` asynchrone laissait Aperçu attendre sans fin ; la vérification doit échouer avec la raison, pour que Claude corrige.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code de sortie 1 ; la sortie commence par « ÉCHEC : build() n'a pas rendu la main en 10 s ».
- **Données** — la recette de `template/.claude/CLAUDE.md` avec `function build(v)` changé en `async function build(v)`.
- **Limites** — seule cette réécriture est essayée : une flèche ou une méthode asynchrone ne l'est pas ; l'attente de 10 s n'est pas mesurée.
</details>
