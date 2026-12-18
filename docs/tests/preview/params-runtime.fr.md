> English : [params-runtime.md](params-runtime.md)

# `test/preview/params-runtime.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/params-runtime.test.mjs`

Unitaire : `runtime/anim-runtime.js` (`describeParams`, `mergeValues`, `applyValues`, `handleMessage`, `describe`, `serialRebuild`), avec une timeline façon GSAP qui enregistre ses appels.

### `params : definitions normalised — label, group, numbers, options, defaults that pass their own check`

Ce que Claude écrit dans `register({ params })` est approximatif ; le runtime doit en faire des réglages propres, en écartant ce qu'il ne peut pas utiliser.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — six clés dans l'ordre ; `taille` `{ type: 'number', label: 'Taille', group: 'Texte', min: 40, max: 160, value: 90 }` ; couleur en minuscules `#1f6f5c` ; options `gauche` / « Par la gauche », `fondu`, le nombre 3 ; entrées bizarres : type inconnu, liste vide et `null` écartés, un défaut sous le minimum → 5, `red` → `#000000`, `oui` → false ; `describeParams(undefined)` vaut `{}`.
- **Données** — les six définitions partagées (`DEFS`) et un jeu bizarre en ligne.
- **Limites** — la sortie seulement ; leur dessin est dans `params-dom.test.mjs`.
</details>

### `params : saved values merged over the defaults ; unknown keys and wrong types ignored`

Un `params.json` enregistré peut être ancien ou retouché à la main ; une mauvaise valeur doit revenir au défaut, jamais casser l'animation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans valeurs → les défauts ; valeurs valides gardées, `#FFF` → `#ffffff`, clé inconnue `autre` écartée ; mauvais types (`12` pour un texte, `'120'` pour un nombre, `null`, `blue`, `haut`, `'false'`) → les défauts ; 999 → 160 ; Infinity → 90 ; un tableau ou `null` → les défauts.
- **Données** — les six définitions et des jeux de valeurs littéraux.
- **Limites** — NaN et les nombres négatifs ne sont pas essayés.
</details>

### `rebuild : the first build starts at 0 and plays ; a change keeps the time and the play state`

Changer un réglage reconstruit l'animation ; elle doit rester au même instant, en lecture ou en pause, pas revenir à 0.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — premier build : appels build, pause, seek 0, play, durée 4 ; à 1.2 s en lecture, de nouvelles valeurs → kill, build, pause, seek 1.2, play, réponse `anim:info` avec les valeurs fusionnées ; en pause à 0.7 → kill, build, pause, seek 0.7, pas de play.
- **Données** — la timeline doublure ; les six définitions.
- **Limites** — le temps de la doublure ne bouge que quand le test le bouge ; le temps de GSAP ne tourne pas.
</details>

### `rebuild : the time is clamped to a shorter new duration ; a declared duration wins over the timeline's`

Un réglage peut raccourcir l'animation ; le temps doit alors tomber dedans, et une durée déclarée l'emporte sur celle de la timeline.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 3 s déclarées sur une timeline de 10 s → durée 3 ; à 9 s une reconstruction va à 3.
- **Données** — une durée déclarée de 3, une timeline de 10 s.
- **Limites** — une timeline plus courte sans durée déclarée n'est pas essayée.
</details>

### `rebuild : one at a time, the latest values win, nothing in between is built`

Glisser un curseur envoie beaucoup de changements ; l'animation doit construire le dernier, pas chaque valeur intermédiaire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — trois reconstructions `A`, `B`, `C` à la suite : les appels 1 et 3 rendent la même promesse ; builds faits : `A`, `C` ; `titre` final `C`.
- **Données** — la timeline doublure.
- **Limites** — un changement qui arrive après la fin du premier build n'est pas essayé.
</details>

### `rebuild : a build that throws answers anim:error`

Un réglage qui casse `build()` doit être signalé à la page, pas laisser Aperçu muet.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un build qui lève « pas de police » → `{ type: 'anim:error', message: 'pas de police' }`.
- **Données** — la doublure, son build remplacé par un qui lève.
- **Limites** — un build qui rend une promesse rejetée n'est pas essayé.
</details>

### `applyValues : a timeline without time() / paused() uses the runtime's own time and play state`

Toutes les animations n'utilisent pas GSAP ; avec une timeline nue, le runtime doit tenir le temps lui-même.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après un seek à 1.5, une reconstruction appelle pause puis seek 1.5.
- **Données** — une timeline en ligne avec seulement seek, pause et play ; durée 2.
- **Limites** — l'état de lecture après une reconstruction en lecture n'est pas vérifié.
</details>

### `runtime 1 : register({ timeline }) answers as before ; anim:params is ignored`

Les animations faites avant les Réglages doivent continuer à marcher comme avant.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `anim:info` → `{ type: 'anim:info', duration: 2, fps: 30, width: 1920, height: 1080, background: 'transparent', params: {}, values: {} }` ; `anim:params` → null, aucun appel à la timeline ; play à 1 → seek 1, play.
- **Données** — un contexte construit à la main avec une timeline qui enregistre.
- **Limites** — `register({ timeline })` lui-même n'est pas appelé.
</details>

### `messages before the first build are not answered`

Avant le premier build il n'y a rien à décrire ; répondre donnerait à la page une mauvaise durée ou taille.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `anim:info` avant tout build → null.
- **Données** — un contexte jamais construit.
- **Limites** — seul `anim:info` est essayé avant le premier build.
</details>

### `seek lets a GSAP timeline run its onUpdate (GSAP suppresses events unless the 2nd argument is false)`

Les animations qui dessinent dans l'`onUpdate` de GSAP montreraient une image périmée au seek si les évènements restaient coupés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le seek à 4 répond `anim:frame` après un seek avec `false` en second argument (dessiné à 4) ; play à 2 dessine à 2.
- **Données** — une timeline en ligne qui ne dessine que si `suppressEvents === false` ; `capture` rend `'bitmap'`.
- **Limites** — la doublure reprend la règle de GSAP telle que le test la lit ; GSAP lui-même ne tourne pas.
</details>

### `poster : the thumbnail's second, kept when declared, clamped to the duration, absent otherwise`

La vignette de la galerie est prise à la seconde « poster » ; une mauvaise valeur ne doit pas donner une image après la fin.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — poster 1.5 gardé, 0 gardé, 9 sur une animation de 4 s → 4 ; `undefined`, -1, `'2'`, NaN → pas de poster ; une animation construite avec poster 2 répond `poster: 2`.
- **Données** — des options en ligne ; une timeline doublure de 3 s.
- **Limites** — la borne n'est pas essayée à travers un build.
</details>

### `applyValues : a GSAP-like timeline (a thenable that resolves only at its end) is used as it is, not awaited`

Une timeline GSAP est « thenable » et ne se résout qu'à sa fin ; l'attendre figerait Aperçu toute la durée de l'animation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `applyValues` finit en moins d'1 s avec un thenable qui ne se résout jamais ; la timeline est cet objet, durée 2, appels pause, seek 0, play ; un build asynchrone qui rend un objet simple en fait la timeline.
- **Données** — un objet `then() {}` en ligne et un objet simple.
- **Limites** — la borne d'1 s est une course de temps ; la vraie timeline de GSAP n'est pas utilisée.
</details>
