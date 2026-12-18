> English : [params-dom.md](params-dom.md)

# `test/preview/params-dom.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/params-dom.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `web/params.js` (et `web/preview.js` pour le dernier test) ; `post`, `state` et `fetch` simulés ; sept définitions de `describeParams` (six types, `text` deux fois), et des valeurs enregistrées.

### `réglages : nothing open, then waiting, then the form for every type with its labels, bounds, options and the loaded values`

Réglages construit son formulaire à partir de ce que l'animation déclare ; chaque type doit avoir le bon champ, ses bornes et sa valeur enregistrée, sinon on modifie la mauvaise chose.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — rien d'ouvert → « Ouvre une animation », bouton et corps cachés ; ouverture → « En attente » ; prête → groupes `Texte`, `Couleurs`, `Mouvement` (et un sans) ; `taille` un nombre 40–160 pas 2 à 120 ; `opacite` un curseur 0.2–1 à 0.5 qui affiche `0,5` ; `bande` une couleur `#ff0000` ; `entree` une liste avec `3` choisi ; `point` une case décochée ; « Enregistré », bouton éteint, rien de posté.
- **Données** — les sept définitions et les valeurs `{ titre: 'Sel', taille: 120, opacite: 0.5, … }`.
- **Limites** — ce sont les widgets de jsdom qui sont relus, pas ceux d'un navigateur ; le champ sans groupe n'est vérifié que comme premier fieldset sans légende, pas son propre input.
</details>

### `réglages : each change posts anim:params with every value, typed ; the section says « non enregistré »`

Chaque changement doit atteindre l'animation aussitôt, chaque valeur dans son type, et la section doit montrer que ce n'est pas encore enregistré.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — opacité 0.75 → `{ type: 'anim:params', values: { …, opacite: 0.75 } }` et `0,75` affiché ; après cinq autres changements, 6 envois et les dernières valeurs `{ titre: 'Sucre', taille: 100, opacite: 0.75, bande: '#00ff00', entree: 'fondu', point: true, libre: '' }` ; le `3` de la liste est envoyé comme nombre 3 ; un nombre vidé n'envoie rien ; « Non enregistré … export vidéo utilise les valeurs affichées », bouton allumé.
- **Données** — les mêmes définitions ; changements posés par `.value` / `.checked` et un évènement `input`.
- **Limites** — seuls des évènements `input` sont envoyés, jamais `change`.
</details>

### `réglages : Enregistrer PUTs the values on screen, then the section is clean ; the defaults button posts the defaults`

« Enregistrer » doit garder ce qui est à l'écran pour la bonne animation ; le bouton des valeurs par défaut doit vraiment les remettre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un PUT vers `/api/animations/nitrites%20titre/params`, `application/json`, les valeurs avec `titre: 'Sucre'` ; « Enregistré », plus rien à enregistrer ; défauts → `{ titre: 'Nitrites', taille: 90, opacite: 0.8, bande: '#1f6f5c', entree: 'gauche', point: true, libre: '' }` envoyés et affichés, leur bouton éteint, « Non enregistré ».
- **Données** — une animation nommée `nitrites titre` (un espace, à encoder) ; une doublure de `fetch` qui répond 200.
- **Limites** — l'enregistrement attend un tour de boucle ; la vraie route est dans `params-api.test.mjs`.
</details>

### `réglages : a refused save says so ; an animation without params gets the sentence`

Un enregistrement raté doit être dit, pas avoir l'air réussi ; une animation sans réglages doit le dire au lieu d'une boîte vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une réponse 404 → exactement « L'enregistrement a échoué : HTTP 404 » ; une animation sans définitions → « Aucun pour cette animation. », la ligne « demander à Claude » visible, corps caché, repli éteint, formulaire vide, bouton caché.
- **Données** — les animations `a` et `ancienne` ; `fetch` qui répond `{ ok: false, status: 404 }`.
- **Limites** — une erreur réseau (fetch rejeté) n'est pas essayée ; la cible du lien d'aide n'est pas vérifiée.
</details>

### `réglages : the header folds the section, and the next page load remembers it`

Replier Réglages libère de la place sous la scène ; le choix doit rester replié à la visite suivante.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le clic sur l'en-tête cache le corps, `aria-expanded="false"`, bouton toujours visible, `anim-studio.paramsFolded` = `'1'` ; une nouvelle page avec cette valeur démarre repliée, un clic la déplie et range `'0'`.
- **Données** — le localStorage de jsdom ; une seconde fenêtre qui reçoit la valeur de la première.
- **Limites** — le rechargement est une nouvelle fenêtre, pas la même origine rechargée ; un stockage bloqué n'est pas essayé.
</details>

### `index.html : Réglages is a section of Aperçu, not a tab, with its stylesheet and script`

Réglages vit dans Aperçu, pas dans un onglet à lui ; la page doit charger son style et son script.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas de `.tabs [data-tab]`, pas de `#preview-select`, pas de `[data-panel="params"]` ; `#params-form` dans la section Aperçu ; `/params.css` lié, `/params.js` chargé en module.
- **Données** — `web/index.html` lu comme texte, aucun script lancé.
- **Limites** — le balisage seulement : que le style ou le script marchent n'est pas vérifié ici.
</details>

### `preview.js relays the animation's anim:ready to Réglages, and its post() reaches the preview frame`

Le formulaire ne doit se remplir que depuis le cadre de l'animation, et ses changements doivent atteindre ce cadre, pas une autre fenêtre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un message prêt venu de `http://evil.example` laisse le formulaire vide ; venu de `http://127.0.0.1:26301` il remplit `titre` avec `Sel` ; passer à `Gras` envoie au cadre `[{ type: 'anim:params', values: { …, titre: 'Gras' } }, 'http://127.0.0.1:26301']` ; un `anim:info` garde `Gras` ; un `anim:error` « build a échoué » s'affiche dans la section.
- **Données** — les vrais `web/preview.js` et `web/params.js` dans une fenêtre ; le cadre d'`index.html` avec son `postMessage` enregistré.
- **Limites** — le `postMessage` du cadre est un enregistreur ; une seule origine étrangère.
</details>
