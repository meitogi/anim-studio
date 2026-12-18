> English : [resolve.md](resolve.md)

# `test/packs/resolve.test.mjs`

Comment l'import d'une animation trouve un pack, aux trois endroits qui résolvent les imports.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/resolve.test.mjs`

La vérification du build (`vite build` avec `runtime/vite.config.mjs`, dans un processus enfant),
l'aperçu (`startPreview` de `server/gallery.mjs` sur un port local) et `runtime/check.mjs` (via
`test/preview/check-run.mjs`). Les données : un pack `dice` qui tient `dice-lib` (`FROM-PACK`) et
`own-lib` (`OWN-FROM-PACK`), et une animation `a` qui importe les deux, avec sa propre copie de
`own-lib` (`OWN-FROM-ANIMATION`).

### `build check : the config Claude runs resolves a pack import, the animation folder first`

Le build que lance Claude pour vérifier son travail doit trouver un pack, tout en gardant une
bibliothèque que l'animation a apportée elle-même.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le JS construit tient `FROM-PACK` et `OWN-FROM-ANIMATION`, pas `OWN-FROM-PACK` ; une
  animation qui importe `not-anywhere` échoue à se construire.
- **Données** — la mise en place ci-dessus, `ANIM_PACKS_DIR` pointé sur la réserve.
- **Limites** — le build qui échoue accepte n'importe quelle erreur ; la place de la boîte à outils
  dans l'ordre n'est pas essayée.
</details>

### `preview : a pack import is served on the preview origin and stamps the pack’s use`

L'Aperçu doit jouer une animation qui utilise un pack, et dire à Stockage que le pack a servi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/animations/a/main.js` répond 200 avec deux imports réécrits ; les deux répondent
  200, l'un avec `FROM-PACK`, l'autre avec `OWN-FROM-ANIMATION` ; `onPackUse` a reçu `dice`.
- **Données** — la mise en place ; des requêtes envoyées avec l'hôte `localhost:26301`.
- **Limites** — dépend de la forme des lignes d'import que Vite réécrit ; les autres origines ne sont
  pas essayées.
</details>

### `check.mjs : a pack import resolves after the folder and the toolkit`

La vérification qui fait tourner une animation dans Node doit trouver un pack elle aussi, sinon une
bonne animation serait déclarée cassée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la recette GSAP du guide plus un import de `dice-lib` (qui lève une erreur s'il ne
  donne pas `FROM-PACK`) sort avec 0 et une sortie qui commence par `OK` ; sans la réserve elle sort
  avec 1 en nommant `dice-lib`.
- **Données** — la recette tirée de `template/.claude/CLAUDE.md` par `test/preview/check-run.mjs`.
- **Limites** — « après la boîte à outils » est dans le nom : aucun paquet présent à la fois dans la
  boîte à outils et dans la réserve n'est essayé.
</details>
