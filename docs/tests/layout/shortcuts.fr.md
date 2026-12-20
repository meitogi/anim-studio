> English : [shortcuts.md](shortcuts.md)

# `test/layout/shortcuts.test.mjs`

Les raccourcis clavier : le registre, son stockage, et le répartiteur dans la page. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/shortcuts.test.mjs`

Unitaire, puis écran dans jsdom : `web/shortcuts.js` importé dans Node (la lecture des touches, les valeurs par défaut, assign, swap, reset, le stockage), puis son répartiteur lancé contre le vrai `index.html` avec `tabs.js`, le test enregistrant quels boutons ont été cliqués et quels événements `anim:shortcut` sont partis ; le dernier test charge `web/preview.js` pour les touches d'Aperçu.

### `keyOf : modifiers first, Shift only for letters and named keys, Alt reads the physical key`

Sur un Mac, Alt+G tape `©` : sans lire la touche physique, aucun raccourci avec Alt ne serait jamais reconnu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `n` → `N`, Maj+E → `Shift+E`, espace → `Space`, Maj+? → `?`, Maj+/ → `/`, `Shift+ArrowLeft`, `Alt+ArrowLeft`, `˜` avec Alt et le code `KeyN` → `Alt+N`, `Ctrl+K`, Maj seule → `''` ; `keyLabel` donne `Maj + ←` et `Espace`.
- **Données** — de simples objets imitant des événements.
- **Limites** — ni Meta, ni Ctrl+Maj ; un seul symbole Alt essayé.
</details>

### `defaults : every action once, a French label, a known scope, no key twice`

Deux actions sur la même touche par défaut laisseraient l'une d'elles morte dès le premier lancement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — chaque entrée de `SHORTCUTS` a un libellé qui commence par une majuscule, une portée parmi `page`, `preview`, `stage`, et une touche qu'aucune entrée précédente n'utilise ; les 21 identifiants attendus sont là ; `search` `/`, `shortcuts` `?`, `play-pause` `Space`, `frame-next` `ArrowRight`, `second-next` `Shift+ArrowRight` ; `back` est fixe.
- **Données** — `SHORTCUTS`.
- **Limites** — le libellé n'est vérifié que sur sa première lettre ; une action en trop ne serait pas remarquée.
</details>

### `assign : a free key is taken and stored ; a held one refused with its holder ; fixed ones never change`

Raccourcis repose sur le registre : il doit refuser une touche prise et garder celles du navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `assign('gallery', 'Alt+G')` vaut `{ ok: true }`, rangé `{ gallery: 'Alt+G' }` ; `Alt+G` pour `files` est refusé avec `conflict` `gallery` / `Galerie`, `files` reste `F` ; `Alt+ArrowLeft` est tenu par `back` ; `back` ne peut pas changer ; un nouveau registre sur le même stockage lit `Alt+G` et `G`, `files` marqué personnalisé.
- **Données** — `memory()`, un stockage dans un objet simple.
- **Limites** — le refus sur `back` ne vérifie que `ok: false`.
</details>

### `swap : the key goes to the action asking, the one holding it takes its old key ; never a fixed one`

L'échange proposé par Raccourcis doit intervertir les deux touches, jamais laisser une action sans touche.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `swap('gallery', 'F')` : `gallery` `F`, `files` `G`, rangé `{ gallery: 'F', files: 'G' }` ; l'échange inverse range `{}` ; une touche libre est une simple affectation ; un échange vers `Alt+ArrowLeft` est refusé (`back`), les deux touches inchangées.
- **Données** — `memory()`.
- **Limites** — le stockage n'est pas relu après le refus.
</details>

### `reset : one line back to its default (refused while another holds it), then all`

« Par défaut » ne doit pas prendre en silence une touche désormais utilisée par une autre action.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `files` sur `G`, `reset('gallery')` est refusé en nommant `files` ; une fois `files` passé sur `Alt+F`, la remise marche et ne range que `{ files: 'Alt+F' }` ; `resetAll()` range `'{}'`.
- **Données** — `memory()`.
- **Limites** — le stockage n'est pas vérifié après le refus.
</details>

### `storage : unreadable, corrupt or stale entries fall back to the defaults`

Une valeur rangée abîmée ne doit pas laisser le studio sans touches.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un stockage qui lève une erreur : `gallery` vaut `G` et l'affectation marche quand même ; `'{oops'` : `G` ; `{"gone":"Q","back":"B","gallery":7}` : `back` reste `Alt+ArrowLeft`, `gallery` reste `G`.
- **Données** — un stockage qui lève une erreur, une chaîne abîmée et une périmée.
- **Limites** — aucune entrée valide mêlée aux déchets : que les bonnes entrées survivent n'est pas montré.
</details>

### `dispatch : a key runs its action and is consumed ; an unknown key goes through`

Les lettres seules sont les déplacements rapides du studio ; une touche inconnue ou Ctrl+lettre doit rester au navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `g`, `F`, `v`, `p`, `n` sont avalées et cliquent `gallery`, `files`, `videos`, `pages-all`, `new-session` dans cet ordre ; `c` met le focus dans `#prompt` ; `q` et Ctrl+G passent.
- **Données** — le vrai `index.html` ; les écouteurs de clic du test sur les boutons du menu.
- **Limites** — enregistre qu'un bouton a été cliqué, pas qu'un panneau s'est ouvert.
</details>

### `dispatch : ignored while typing in a field, a textarea or a select ; Space on a button stays a click`

Taper « g » dans la zone de saisie doit écrire un g, pas ouvrir la galerie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `g` et `/` dans `#prompt`, `g` sur `#gallery-sort`, `n` dans `#token-input` passent tous ; rien n'est cliqué ; puis, sur un registre avec une action Espace et une action Entrée, Espace et Entrée sur un `<button>`, un `<a>`, un `<summary>` et un `<select>` n'agissent pas (le clic du navigateur) alors que sur un `<div>` les deux agissent.
- **Données** — le vrai `index.html`, des événements envoyés aux champs.
- **Limites** — le cas Espace tourne sur un petit registre autonome, pas sur les boutons de la page ; le `#preview-replay` de la page est dans le test de dispatch « les touches du panneau veulent le panneau » plus bas.
</details>

### `` dispatch : an action marked `typing` works in a field ``

Certaines touches (envoyer avec Ctrl+Entrée) doivent marcher depuis la zone de texte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un registre d'une action `Ctrl+Enter`, `typing: true` : depuis une zone de texte elle tourne une fois et l'événement est avalé.
- **Données** — `createShortcuts({ list })`, une zone de texte dans sa propre fenêtre jsdom, la cible forcée.
- **Limites** — la cible est posée à la main, pas par le focus.
</details>

### `dispatch : nothing while a dialog is open ; a re-assigned key moves the action`

Une touche changée dans Raccourcis doit marcher tout de suite, et les touches ne doivent pas agir derrière un dialogue ouvert.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `{ gallery: 'Alt+G' }` rangé : `g` passe, Alt+G ouvre la galerie ; `#settings` ouvert, `v` ne fait rien.
- **Données** — la valeur rangée avant le chargement.
- **Limites** — « ouvert » est l'attribut `open`, pas un dialogue modal.
</details>

### `dispatch : the panel keys need the panel ; Aperçu keys need Aperçu, the arrows its stage`

Espace et les flèches font défiler ailleurs : elles ne doivent agir sur l'animation que quand Aperçu est là.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — panneau caché : `e`, `x`, Espace passent ; panneau affiché : `e`, `x` agissent ; une animation ouverte, Espace sur `#preview-replay` reste au bouton, sur la page il lance la lecture ; `r`, Maj+E agissent ; → n'agit qu'avec le focus sur `#preview-stage` ; envoyés : `panel-wide`, `panel-close`, `preview:play-pause`, `preview:replay`, `preview:export`, `preview:frame-next`, `preview:second-prev`.
- **Données** — le vrai `index.html` et `tabs.js`, les événements `anim:shortcut` enregistrés.
- **Limites** — `preview.js` n'est pas chargé ici : l'événement part, la réaction est l'affaire du test suivant.
</details>

### `search : « / » goes to the search field of the view on screen`

« / » est le réflexe pour chercher : il doit atteindre le champ de la vue affichée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans panneau : `/` passe ; panneau affiché et un champ de recherche dans `.gallery-head`, `/` est avalé et lui donne le focus.
- **Données** — un `<input type="search">` ajouté par le test.
- **Limites** — le champ est celui du test ; lequel gagne entre plusieurs n'est pas essayé.
</details>

### `Aperçu (preview.js) : Space pauses then plays, ← → seek one frame, Shift one second, R replays, Shift+E exports`

Avancer image par image, c'est ainsi qu'on vérifie une animation avant de l'exporter.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — lecture / pause alterne `data-paused` et envoie `anim:pause`, `anim:play` ; cliquer l'image donne le focus à `#preview-stage` ; `second-next`, `frame-next`, `frame-prev`, `second-prev` ×2 vont à `1`, `1.04`, `1`, `0`, `0` ; les compteurs affichent `0.00 s / 4.00 s` et `image 1 / 100` ; l'export clique `#export-start` une fois ; rejouer envoie exactement `{ type: 'anim:play', t: 0 }`.
- **Données** — `web/preview.js` dans jsdom ; le `postMessage` du cadre enregistré, qui répond à chaque déplacement par une image de doublure ; un `anim:ready` de 4 s à 25 images par seconde.
- **Limites** — pas de vraie animation, rien n'est dessiné ; les actions arrivent en événements `anim:shortcut`, pas en touches.
</details>
