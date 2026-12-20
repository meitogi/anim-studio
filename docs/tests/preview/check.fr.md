> English : [check.md](check.md)

# `test/preview/check.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/check.test.mjs`

Processus fils : `runtime/check.mjs` avec le vrai gsap, sur la recette du guide et ses variantes, par `test/preview/check-run.mjs` (un dossier temporaire dans le dépôt).

### `check : the guide's GSAP recipe starts, and is placed at five times`

Le guide dit à Claude de copier cette recette ; si elle échoue elle-même à la vérification, chaque nouvelle animation naît cassée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code de sortie 0 ; la sortie commence par `OK : <n> s, 30 i/s, 1920×1080, <n> réglages ; prête, et placée sans erreur`.
- **Données** — le premier bloc `html` de `template/.claude/CLAUDE.md` qui contient `register({ params, build`.
- **Limites** — seule la ligne de réussite est lue ; les cinq instants ne sont pas listés.
</details>

### `check : an error in the drawing at some time is reported with that time`

Un dessin qui casse en cours de route donnerait un Aperçu figé ; la vérification doit le voir avant « Animation prête ».

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code de sortie 1 ; toute la sortie est `ÉCHEC : à 0.7 s : trait cassé`, le premier temps où le dessin lève l'erreur.
- **Données** — la recette avec `if (s.text > 0.5) throw new Error('trait cassé')` avant son `clearRect`.
- **Limites** — le temps est celui de la recette (0.7 s) : une recette d'une autre durée le déplace.
</details>

### `check : a missing register() is said`

Sans `register()` la page attend sans fin ; la vérification doit le dire clairement, dans les mots que Claude lit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code de sortie 1 ; la sortie contient « ne dit jamais qu'elle est prête en 1.5 s ».
- **Données** — la recette sans sa ligne `register({ params, build` ; `ANIM_CHECK_READY_MS=1500`.
- **Limites** — l'attente par défaut de 15 s ne tourne pas.
</details>

### `check : a WebGL animation whose library makes elements with createElementNS (three.js) is « not checkable », not a failure`

Les animations 3D ne se vérifient pas ici ; la vérification doit dire « non vérifiable » plutôt qu'échouer, et ne laisser aucun fichier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — code de sortie 2 ; la sortie commence par « NON VÉRIFIABLE ICI : l'animation utilise webgl2 » ; le dossier de l'animation ne contient que `index.html`.
- **Données** — la recette avec une ligne `createElementNS(…, 'canvas').getContext('webgl2')`, comme le fait three.js.
- **Limites** — aucun three.js n'est chargé ; un contexte `webgl` (version 1) n'est pas essayé.
</details>
