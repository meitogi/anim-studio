> English : [feature-map.md](feature-map.md)

# `test/shared/feature-map.test.mjs`

Chaque fichier source appartient à une fonctionnalité, pour qu'on retrouve son code, ses docs et ses tests par son nom. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/feature-map.test.mjs`

`scripts/feature-map.mjs` lancé en processus enfant, sur cette copie et sur de petits dépôts git inventés dans un dossier temporaire.

### `the real tree : no file outside the map, and docs/features/README.md is the page the map gives`

Un nouveau fichier qu'aucune fonctionnalité ne possède, ou une page de carte périmée, feraient mentir les docs des fonctionnalités.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `feature-map.mjs --check` sur la copie sort avec 0 et affiche exactement `leftovers and other problems : 0`.
- **Données** — cette copie.
- **Limites** — seulement ce que `--check` signale ; les deux tests suivants prouvent qu'il signale.
</details>

### `a complete map passes, and its page lists each feature with the tests that name its files`

Montre que la page écrite par le script est juste : chaque fonctionnalité, ses tests, ses docs de la 0.1, les fichiers qu'aucun test n'atteint.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `--write` sort avec 0 ; la page a la ligne `| [chat](#chat) | Chat | Write to Claude. |`, les tests de chat `(1) : [test/chat/chat.test.mjs]` et ses docs `[README.md#the-chat-in-short]`, le test d'examples `test/examples.test.mjs`, et « Not tested » vaut exactement `scripts/feature-map.mjs` et `server/alone.mjs` ; `--check` affiche ensuite 0 problème.
- **Données** — dix fichiers inventés (un test qui importe `server/talk.mjs`, une aide qui lit `talk.js` par son nom) et une carte de deux fonctionnalités plus `shared`, dans un dépôt git temporaire.
- **Limites** — un seul petit graphe d'imports ; chaque fonctionnalité nomme un test.
</details>

### `--check fails and names a forgotten file, a file claimed twice, a dead entry, a missing passage, a stale page`

Prouve que chaque sorte d'erreur de carte est attrapée et nommée, donc que le vert du vrai arbre veut dire quelque chose.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après un changement de la carte et l'arrivée de `gateway/new.mjs`, `--check` sort avec 1 et affiche, triés : la page est périmée, `README.md#no-such-heading` n'existe pas, `web/gone.js` ne correspond à aucun fichier, `web/talk.js` est dans 2 fonctionnalités, `gateway/new.mjs` dans aucune, et 5 problèmes.
- **Données** — les mêmes fichiers inventés plus `gateway/new.mjs`, dans un nouveau dépôt temporaire ; la page écrite depuis la première carte, puis la carte modifiée.
- **Limites** — lignes comparées triées : leur ordre n'est pas vérifié ; un cas de chaque sorte.
</details>
