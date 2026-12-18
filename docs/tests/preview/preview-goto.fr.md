> English : [preview-goto.md](preview-goto.md)

# `test/preview/preview-goto.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/preview-goto.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/preview.js` (et `web/shortcuts.js`, `web/settings.js` et les onglets par `test/tabs-dom.mjs` pour le dernier test) ; chaque `anim:seek` vers le cadre reçoit sa réponse après 1 ms.

### `gotoTime : seconds with a point or a comma, image numbers from 1, clamped ; anything else refused`

« Aller à » doit comprendre ce qu'on tape : `1,5` comme `1.5`, des numéros d'image depuis 1, et refuser le reste.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — image `46` à 4 s / 25 i/s → 1.8 ; `' 1 '` et `0` → 0 ; `999` → 3.96 ; temps `1.5`, `1,5`, `2`, `,25`, `1.5 s` → 1.5, 1.5, 2, 0.25, 1.5 ; `12` → 4 ; `''`, `abc`, `1.2.3`, `-1`, `1:30`, `4e2`, `46 images` → null pour les deux ; image `1.5` → null.
- **Données** — la fonction appelée directement à 25 et 30 i/s.
- **Limites** — 24 et 60 i/s ne sont pas essayés ; le champ lui-même est dans les tests suivants.
</details>

### `step buttons : off with no animation ; ›  one image, Maj one second, ‹ back, each pauses`

Vérifier une image, c'est avancer une image à la fois ; les boutons doivent bouger d'une image exactement, ou d'une seconde, et mettre en pause.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans animation : tous deux éteints, temps `–` ; trois › → seeks 0.04, 0.08, 0.12, « image 4 / 100 », en pause ; Maj+› → « 1.12 s », image 29 ; ‹ → 28 ; deux Maj+‹ → « 0.00 s », image 1 ; à 50 i/s choisis pour l'export, › → « image 2 / 200 ».
- **Données** — un onglet `exemple`, 4 s à 25 i/s.
- **Limites** — les flèches du clavier ne sont pas essayées, seulement les boutons.
</details>

### `« Aller à » : 46 in image, 1.5 or 1,5 in s, Entrée pauses there ; clamped ; garbage refused ; Échap gives up`

Taper un temps ou une image doit y aller et mettre en pause ; une entrée fausse doit être refusée visiblement et ne rien changer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — champs non modifiables sans animation ; en lecture ils montrent `0.50` et `13` ; y entrer met en pause (un `anim:pause`) et un temps tardif n'écrase pas la saisie ; Entrée sur `46` → seek 1.8 ; `1,5` s → image 38 ; `12` s, `500` → la fin ; `0` → image 1 ; `abc`, image `1.5`, `-1`, vide → classe `refused`, `aria-invalid`, ancienne valeur rendue, pas de seek, rouge parti après 750 ms ; Échap et sortir du champ abandonnent.
- **Données** — le même onglet et le même cadre simulé.
- **Limites** — la saisie est simulée par `textContent` et des évènements ; le rouge est attendu par un délai fixe de 750 ms.
</details>

### `per tab : switching shows the other animation's time and image, and back`

Chaque onglet d'animation garde sa position ; changer d'onglet doit montrer le temps et l'image de cet onglet, pas du précédent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `exemple` à l'image 32 → « 1.24 s / 4.00 s » ; onglet `long` → `–`, › éteint ; prête (2 s, 30 i/s) → « image 1 / 60 » ; `1,5` → image 46 ; seeks `exemple@1.24`, `long@1.5` ; retour à `exemple` → sa barre revient.
- **Données** — deux onglets construits en ligne.
- **Limites** — les évènements d'onglet sont envoyés par le test, pas par `web/tabs.js`.
</details>

### `« Aller à une image » : I by default, scope Aperçu, in Raccourcis ; it focuses the image field, paused`

Une touche pour aller à une image évite d'attraper la souris ; elle doit figurer dans Raccourcis et ne marcher qu'avec Aperçu ouvert.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `SHORTCUTS` contient `{ id: 'goto-image', label: 'Aller à une image', key: 'I', scope: 'preview' }` ; Raccourcis l'affiche avec « Aperçu ouvert » ; on peut la changer en Maj+I ; `i` sur la page est pris, met le focus sur le champ image, met en pause ; `10` → image 10.
- **Données** — la page avec les scripts d'onglets, raccourcis et paramètres ; le cadre simulé.
- **Limites** — seul `i` sur la page est essayé ; la touche sans effet quand Aperçu est fermé, et les conflits avec d'autres raccourcis, ne le sont pas.
</details>
