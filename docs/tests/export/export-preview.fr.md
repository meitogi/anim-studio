> English : [export-preview.md](export-preview.md)

# `test/export/export-preview.test.mjs`

Export — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/export/export-preview.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/preview.js` ; le cadre de l'animation répond à chaque `anim:seek`, le `blender` est une doublure avec une seule méthode `frame()`, et le temps est une horloge virtuelle menée par le test.

### `« Comme la vidéo » off : the stage plays live, nothing is seeked`

Éteint, « Comme la vidéo » doit laisser Aperçu jouer en direct ; le pas à pas est plus lent et seulement sur demande.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le bouton est `aria-pressed="false"`, son titre dit « plus lente » ; l'animation prête, aucun seek n'est envoyé.
- **Données** — une animation de 0.08 s à 30 i/s, 64×36.
- **Limites** — vérifie seulement que rien n'est demandé, pas que la scène joue en direct.
</details>

### `« Comme la vidéo » on : every frame of the video at the export's frame rate, then stops on the last ; off plays on from there`

Ce qu'Aperçu montre « comme la vidéo » doit être les images que l'export fera, à la cadence de l'export.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 25 i/s : seeks `[0, 0.04]`, aucun à 0.08, le temps lit `0.04 s / 0.08 s`, pas de marque de flou ; éteindre poste `{ type: 'anim:play', t: 0.04 }` ; cadence laissée vide et « Rejouer », seeks `[0, 1/30]` et pas de play.
- **Données** — la même animation de 0.08 s ; l'horloge virtuelle.
- **Limites** — temps virtuel, clip de deux images : la vraie cadence n'est jamais vue.
</details>

### `« Comme la vidéo » with blur : each frame is the blend of its sub-frames, drawn over the animation`

Avec le flou choisi, l'aperçu doit montrer les images mélangées : ce qu'on voit avant d'exporter est ce qu'on obtient.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à 25 i/s flou 4, le blender reçoit `subTimes(0, 25, 4)` puis `subTimes(0.04, 25, 4)`, les seeks sont ces temps dans l'ordre ; largeur 64 ; la scène porte `data-blurred` avec un `canvas.stage-blur` de 64 de large, dessiné deux fois ; ôter le flou retire la marque.
- **Données** — l'animation de 0.08 s ; la doublure du blender.
- **Limites** — la doublure ne fait pas la moyenne (c'est `blur.test.mjs`) ; les pixels de la surcouche ne sont pas lus.
</details>

### `« Comme la vidéo » : another animation opened stops the stepping ; its anim:ready starts it again from 0`

Ouvrir une autre animation doit arrêter l'ancien pas à pas ; sinon deux passes se disputent la scène et les images se mélangent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après le pas à pas d'une animation de 10 s, ouvrir `exemple` ajoute au plus un seek ; une fois prête, les premiers seeks sont `[0, 0.04]`.
- **Données** — `long` (10 s) puis `exemple` (0.08 s), à 25 i/s.
- **Limites** — un seek tardif est toléré : une passe qui en envoie exactement un de plus passe.
</details>
