> English : [blur.md](blur.md)

# `test/export/blur.test.mjs`

Export — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/export/blur.test.mjs`

Unitaire : la partie pure de `web/blur.js` (`subTimes`, `accumulate`, `average`, `SHUTTER`) sur des tableaux de pixels en ligne.

### `sub-frame times : t + (k + 0.5) / n × shutter / fps, inside the first half of the frame interval`

Le flou de mouvement échantillonne chaque image de la vidéo à plusieurs instants ; de mauvais instants étaleraient le mouvement en avant ou en arrière.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `SHUTTER` vaut 0.5 ; `subTimes(1, 30, 4)` donne 4 valeurs, chacune `1 + (k + 0.5) / 4 / 60` à 1e-12 près ; `subTimes(0, 60, 8)` : 8 valeurs, espacées de `1/8/120`, la dernière avant `0.5/60` ; `subTimes(2, 24, 1)` vaut `[2 + 0.25/24]`.
- **Données** — des nombres en ligne.
- **Limites** — les valeurs attendues sont écrites avec la même formule : le test fige la formule, pas une image de référence.
</details>

### `average : opaque pixels mix in linear light, not in sRGB numbers`

Faire la moyenne des couleurs comme de simples nombres assombrit les bords flous ; le flou doit mélanger en lumière linéaire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — noir + blanc → `[188, 188, 188, 255]` (pas 128) ; pour chaque octet v, quatre pixels identiques `[v, 255-v, v, 255]` reviennent inchangés ; quatre sous-images (rouge, rouge, noir, noir) sur deux pixels, le second bleu dans toutes → `[188, 0, 0, 255, 0, 0, 255, 255]`.
- **Données** — des tableaux RGBA en ligne, et une boucle sur les 256 valeurs d'octet.
- **Limites** — pixels opaques seulement ; deux couleurs différentes non noires ne sont pas mélangées.
</details>

### `average : alpha-weighted — a transparent sub-frame lowers the opacity, never darkens the colour`

Sur une vidéo transparente (WebM), une forme qui bouge doit s'estomper sur ses bords, pas noircir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — rouge puis trois transparents → `[255, 0, 0, 64]` ; vert + un pixel transparent avec des octets de couleur → `[0, 255, 0, 128]` (ces octets ignorés) ; deux transparents → `[0, 0, 0, 0]` ; rouge et bleu à demi transparents → `[188, 0, 188, 128]` ; blanc + noir à alpha 85 → alpha 170, rouge 225.
- **Données** — des tableaux RGBA en ligne.
- **Limites** — deux ou quatre sous-images seulement ; 225 est une valeur arrondie que le commentaire du test calcule.
</details>
