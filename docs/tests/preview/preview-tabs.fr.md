> English : [preview-tabs.md](preview-tabs.md)

# `test/preview/preview-tabs.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/preview-tabs.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/preview.js` et `web/params.js` ; évènements d'onglet envoyés par le test, `postMessage` des cadres enregistré et seeks répondus.

### `switching animation tabs : each its frame, kept and paused ; back as it was, nothing reloaded`

Passer d'un onglet d'animation à l'autre ne doit pas les recharger : chacun garde son cadre, son temps, son aspect et ses Réglages non enregistrés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `exemple` reçoit `…/animations/exemple/`, ratio 9/16 ; après un nouvel aspect (noir, 1:1, `Gras`), le temps 1.25 et un clic sur le bouton lecture (qui met en pause), `long` ouvre un second cadre, celui d'`exemple` est caché mais gardé ; son état `{ t: 1.25, paused: true, background: 'black', reference: '', aspect: '1/1', asVideo: false, values: { titre: 'Gras' }, saved: { titre: 'Sel' } }` ; retour : le même objet cadre, noir, carré, en pause, « 1.25 s / 4.00 s », `Gras`, « Non enregistré » ; fermer un onglet retire son cadre.
- **Données** — deux onglets en ligne ; un réglage texte `titre`.
- **Limites** — « pas rechargé » veut dire le même objet dans jsdom, pas la navigation d'un navigateur.
</details>

### `a tab with a saved state (a reload, a reopen) : once ready, its time, play state, look and unsaved Réglages`

Après un rechargement, un onglet doit revenir où il était : temps, pause, fond, format et Réglages pas encore enregistrés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — fond vert tout de suite ; une fois prête, le premier envoi est `{ type: 'anim:params', values: { titre: 'Gras' } }`, puis un seek à 2 ; en pause ; `Gras` dans le formulaire, « Non enregistré » ; ratio 16/9, pas le 1080×1920 de l'animation.
- **Données** — un état d'onglet `{ t: 2, paused: true, background: 'green', reference: '', aspect: '16/9', asVideo: false, values: { titre: 'Gras' }, saved: { titre: 'Sel' } }`.
- **Limites** — `reference` et `asVideo` ne sont pas vérifiés après le retour.
</details>

### `timeline : under the stage, one notch per image ; a drag pauses on that image and the time says it ; playing moves it`

La ligne de temps sous la scène sert à trouver un moment ; un glissé doit tomber sur des images entières, mettre en pause, et dire où il est.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — éteinte sans animation ; prête : max 4, pas 1/25 ; le temps 1 la met à 1 ; des entrées à 2.4, 2.8, 3 → seeks 2.4 et 3 seulement ; en pause, « 3.00 s / 4.00 s », « image 76 / 100 ».
- **Données** — un onglet, 4 s à 25 i/s.
- **Limites** — le glissé est trois évènements `input` ; les seeks sautés dépendent d'une attente de 30 ms.
</details>

### `« Rejouer » then « Comme la vidéo » at once : the stepping starts from 0, not from where the animation was`

« Rejouer » puis « Comme la vidéo » aussitôt doit avancer depuis le début ; avancer depuis l'ancien temps sauterait le début.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 4 s « Rejouer » affiche « 0.00 s / 4.00 s » tout de suite ; « Comme la vidéo » donne ensuite au moins 3 seeks en 200 ms, le premier à 0.
- **Données** — un onglet, 4 s à 25 i/s.
- **Limites** — une borne de temps ; le pas à pas lui-même est dans `test/export/export-preview.test.mjs`.
</details>
