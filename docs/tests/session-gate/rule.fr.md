> English : [rule.md](rule.md)

# `test/session-gate/rule.test.mjs`

La règle de l'encart à ses limites, et la marque que le serveur pose sur un exemple livré.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/rule.test.mjs`

Unitaire : `gateReason`, `sleptFr` et les seuils de `web/gate-rule.js`, `railSessions` de `server/sessions.mjs`, dans Node.

### `thresholds : 60 % of the context, 60 min when the cache does not say`

Les deux nombres sur lesquels reposent chaque décision de l'encart et chaque texte de l'Aide ne peuvent pas changer sans qu'on le voie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GATE_CONTEXT_AT` vaut `60` ; `CACHE_TTL_DEFAULT` vaut `60`.
- **Données** — les deux constantes exportées.
- **Limites** — aucune décision n'est prise ici ; le « 60 % » écrit dans l'Aide n'est pas comparé à la constante.
</details>

### `long : 59 % passes, 60 % gates`

Une session qui remplit le contexte reçoit l'encart exactement à 60 %, jamais un point trop tôt ni trop tard.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `gateReason` donne `null` à 59 %, `'long'` à 60 % et 97 %, `null` quand le pourcentage est `null`.
- **Données** — en ligne : un identifiant de session, un `now` fixe de `10_000_000_000`.
- **Limites** — pourcentages entiers seulement (pas de 59,9) ; aucun cache donné, la branche « froid » ne tourne pas ici.
</details>

### `cold : a 5-minute cache after 5 min, a 1-hour one after 60, an unknown one after 60`

Une session endormie reçoit l'encart quand son cache a expiré : la personne est prévenue avant qu'une réponse coûte deux fois plus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dernière réponse il y a `m` minutes : (4 min, durée 5) `null`, (5, 5) `'cold'`, (59, 60) `null`, (60, 60) `'cold'` ; durée `null` : 59 `null`, 60 `'cold'` ; durée absente : 60 `'cold'` ; pas d'heure de cache `null` ; `busy: true` à 90 min `null`.
- **Données** — en ligne, via les aides `at(m, ttl)` et `min(n)` du fichier.
- **Limites** — `busy` n'a qu'un cas ; la raison « exemple » n'est pas mêlée ici.
</details>

### `order : an example first, then cold, then long ; a new session never`

Quand plusieurs raisons valent à la fois, l'encart montre la bonne, et une session pas encore commencée n'en reçoit jamais.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `example: true` l'emporte à 10 % et à 80 % avec un cache de 300 minutes ; 80 % avec ce vieux cache donne `'cold'` ; 80 % avec un cache d'une minute donne `'long'` ; `id: null` avec `example: true` donne `null` ; `gateReason(null)` donne `null`.
- **Données** — valeurs en ligne.
- **Limites** — `id: null` n'est essayé qu'avec `example` ; `busy` n'est jamais combiné à un exemple.
</details>

### `sleptFr : minutes up to 2 h, then hours, then days`

Le « dort depuis … » de l'encart se lit naturellement en français à toutes les échelles.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 72 min `'72 min'`, 119 min `'119 min'`, 120 min `'2 h'`, 47 h 59 `'47 h'`, 48 h `'2 j'`, -5 ms `'0 min'`.
- **Données** — valeurs en millisecondes, en ligne.
- **Limites** — les jours ne sont essayés qu'à 48 h pile.
</details>

### `` railSessions : a shipped example (delivered) is marked `example`, the others not ``

La page ne peut montrer l'encart « Refaire cet exemple » que si le serveur dit quelles sessions sont livrées avec le studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `[id, example, lastModified]` du rail vaut `[[mine, false, 2000], [shipped, true, 1000]]`, la plus récente d'abord.
- **Données** — deux sessions (`Exemple`, `À moi`) et un relevé `delivered` qui contient `sessions/<id livré>` et `animations/exemple`.
- **Limites** — un seul exemple livré ; rien ne montre que l'entrée `animations/` est ignorée pour la marque.
</details>
