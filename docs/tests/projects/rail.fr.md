> English : [rail.md](rail.md)

# `test/projects/rail.test.mjs`

Le rail des sessions : deux lettres par session une fois replié, ce qui tourne, comment les lignes bougent.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/rail.test.mjs`

Écran dans jsdom : `index.html` avec `projects.js`, `copy.js` et `app.js` ; `fetch` répond les sessions du test et aucun projet.

### `rail : two letters per session, never the same twice, the title as tooltip`

Dans le rail replié chaque session reste reconnaissable, et deux ne se ressemblent jamais.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les lettres valent `['CA','CL','PV','QE','QP','CE','C2','OK','ST']`, toutes différentes ; l'infobulle est le titre entier, « Sans titre » pour un titre vide.
- **Données** — neuf titres en ligne, de « Crée animations/essai-confetti/ : 3 s de confettis » à `''`.
- **Limites** — les lettres attendues ne valent que pour ces neuf titres ; liste simple, sans projet.
</details>

### `rail : « en cours » with its seconds, « attend ta réponse » for a waiting one ; the marks follow the status`

Le rail dit quelles sessions travaillent et lesquelles attendent la personne, même celles qui ne sont pas à l'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une ligne en cours : `data-live` `running`, « en cours », « 42 s », une marque ; une en attente : `waiting`, « attend ta réponse » ; les inactives rien ; rafraîchir la liste garde les marques ; un statut vide les efface.
- **Données** — quatre sessions ; un `status` avec `since` à 42 s et 5 s.
- **Limites** — les textes sont lus, pas l'animation de la marque.
</details>

### `rail : a session a message moves slides to its place (FLIP, 200 ms ease-out) ; the others slide too ; same order, no motion`

Une ligne qui saute en tête y glisse : l'œil peut la suivre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — même ordre : aucune animation ; `[c, a, b, d]` : `c` depuis `translateY(80px)`, `a` et `b` depuis `translateY(-40px)`, vers `none`, 200 ms `ease-out` ; `d` non animée.
- **Données** — `getBoundingClientRect` simulé à 40 px par ligne, `animate` enregistré.
- **Limites** — positions venues de la doublure, pas d'une mise en page ; l'animation ne joue jamais.
</details>

### `rail : prefers-reduced-motion — the new order at once, no motion`

Une personne qui a demandé moins de mouvement à son système n'en a aucun.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `prefers-reduced-motion: reduce`, `[d, a, b, c]` s'affiche et rien n'est animé.
- **Données** — `matchMedia` qui répond oui.
- **Limites** — un seul réordonnancement.
</details>

### `rail : a turn that starts or ends in any session fetches the list again (its place may change) ; a status with the same running sessions does not`

Une session finie en arrière-plan prend sa nouvelle place sans rechargement, et la liste n'est pas redemandée pour rien.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/api/sessions` est redemandé une fois de plus quand b démarre, pas quand b attend, une fois de plus quand b finit.
- **Données** — messages `status` ; `fetch` note ses chemins.
- **Limites** — compte les requêtes, pas leur contenu ; repose sur une attente de 10 ms.
</details>
