> English : [diff.md](diff.md)

# `test/skills/diff.test.mjs`

Le diff ligne à ligne de « Comparer » dans l'onglet Skills. Chapitre : [README.fr.md](README.fr.md)

## `test/skills/diff.test.mjs`

Unitaire : `lineDiff`, `foldKept` et `DIFF_CELLS_MAX` de `web/diff.js`, sur des textes en ligne.

### `lineDiff : kept, removed and added lines in reading order`

« Comparer » doit montrer ce qui a changé entre votre skill et le nouveau, ligne à ligne, dans
l'ordre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `a b c` contre `a B c d` donne exactement ` a`, `-b`, `+B`, ` c`, `+d` ; `''` contre
  `x` → `+x` ; `x` contre `''` → `-x` ; le même texte → ` same`.
- **Données** — des chaînes en ligne.
- **Limites** — ni CRLF ni cas de retour à la ligne final.
</details>

### `lineDiff : texts too big for the table are all removed then all added`

Un skill énorme ne doit pas figer la page pendant la comparaison : au-delà d'une taille, le diff
renonce et montre l'ancien puis le nouveau.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour un texte de `ceil(√DIFF_CELLS_MAX) + 1` lignes contre le même plus `more`, la
  première ligne est un retrait et la dernière vaut `more`.
- **Données** — des lignes générées `l0`… ; `DIFF_CELLS_MAX` de `web/diff.js`.
- **Limites** — seules la première et la dernière ligne sont vérifiées, pas que toutes sont retirées
  puis ajoutées.
</details>

### `foldKept : long kept runs fold to a count, two lines of context around each change`

Une ligne changée dans un long skill doit apparaître avec un peu de contexte, pas le fichier entier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 20 lignes avec `l10` changée en `L10` se replient en exactement `… 8`, ` l8`, ` l9`,
  `-l10`, `+L10`, ` l11`, ` l12`, `… 7`.
- **Données** — des lignes générées.
- **Limites** — un changement au milieu : deux changements proches, ou un au début ou à la fin, ne
  sont pas essayés.
</details>
