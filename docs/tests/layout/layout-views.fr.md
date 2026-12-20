> English : [layout-views.md](layout-views.md)

# `test/layout/layout-views.test.mjs`

Les vues du panneau latéral, telles que la page les fait tourner. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/layout-views.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `style.css`, `layout.css`, `pages.css` intégrés, et les scripts de la page `copy.js`, `app.js`, `tabs.js`, `pages.js`, `layout.js` (`terminal.js` dans un test) ; une fenêtre de 1024 px, pour que les règles larges s'appliquent ; `fetch` répond `/api/pages` (deux pages) et `/api/animations` (trois), le WebSocket et Aperçu sont des doublures.

### `« En grand » : the panel over the whole width, rail and chat hidden, header kept ; back beside`

Sans lui, « En grand » pourrait cacher l'en-tête ou oublier de rendre le chat quand le panneau se ferme.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `data-panel` passe de `closed` à `beside` puis `wide` ; le libellé du bouton passe de `Afficher en grand` à `Revenir à côté du chat` ; `.rail`, `.chat`, `.splitter` prennent `display: none`, pas `header.top` ni `#side-panel` ; `anim-studio.panelMode` vaut `wide`, gardé à travers chaque vue et Échap ; fermer remontre le chat, rouvrir redonne `wide`, le bouton remet `beside`.
- **Données** — les feuilles de style de la page ; `matchMedia` qui répond « pas étroit ».
- **Limites** — « caché » est le `display` calculé par la cascade : un panneau poussé hors de l'écran ou une boîte de taille nulle passent.
</details>

### `« En grand » remembered : a fresh load opens the panel full width`

Qui travaille en pleine largeur devrait sinon recliquer « En grand » après chaque rechargement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `anim-studio.panelMode = 'wide'` rangé avant le chargement, ouvrir Aperçu donne `data-panel="wide"` et le chat en `display: none`.
- **Données** — la valeur rangée, les mêmes doublures.
- **Limites** — seul Aperçu est ouvert après le chargement ; la réécriture de la valeur n'est pas vérifiée.
</details>

### `« Ouvrir à côté » on a chat card leaves « En grand » : the session on the left, the view on the right`

Kev, en testant la 0.2.0 : « Ouvrir à côté » veut dire la session à gauche et la vue à droite — un « En grand » mémorisé ne doit pas recacher le chat.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour une carte d'animation, de page et de plan, chaque fois après « En grand » et le
  panneau fermé : le bouton de la carte ouvre le panneau `beside`, le chat s'affiche, `panelMode`
  est enregistré à `beside`.
- **Données** — `panelMode` = `wide` dans le localStorage au chargement ; trois fausses cartes.
- **Limites** — les cartes viennent directement de `resultCard()`, pas d'un message du chat.
</details>

### `« En grand » on a narrow window : no button, the sheet as before`

Sur une fenêtre de la taille d'un téléphone, la pleine largeur n'a pas de sens : le bouton doit disparaître, quoi qu'il ait été rangé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `#panel-wide` est `hidden` et `data-panel` vaut `beside` alors que le mode rangé est `wide`.
- **Données** — `matchMedia` qui répond toujours `matches: true`.
- **Limites** — une doublure constante, pas un redimensionnement : une fenêtre rétrécie panneau ouvert n'est pas essayée.
</details>

### `page tabs : one per page named by its title, kept alive, a reload each, closed by ×`

Une page de plan rechargée à chaque changement d'onglet perdrait ce que la personne y a saisi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ouvrir `notes`, `sources`, `notes` donne deux onglets `Carnet de notes`, `Sources` ; le `src` du cadre est `http://127.0.0.1:26301/pages/notes/` avec le `sandbox` `allow-scripts allow-same-origin allow-forms allow-downloads` ; partir puis revenir garde le même cadre (toujours attaché, même `contentWindow`, aucun `load`) ; le bouton de rechargement réécrit le `src` ; la × retire le cadre et montre `sources`.
- **Données** — deux pages dans le fichier (`notes`, `sources`) servies par `/api/pages` simulé.
- **Limites** — jsdom ne charge pas le cadre : « pas rechargé » repose sur l'identité du `contentWindow` ; la chaîne du sandbox est comparée, pas le comportement de la page dedans.
</details>

### `page tabs : no cap — ten pages, ten tabs, each with its frame`

Un plafond caché refuserait en silence la onzième page qu'on ouvre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `p1` … `p10` ouverts : `openPages()` liste les dix, dix `iframe.page-frame`, la page courante `p10`.
- **Données** — dix noms inventés, absents de la liste des pages.
- **Limites** — des comptes seulement : ni libellé d'onglet, ni adresse de cadre.
</details>

### `header « Pages » : a menu of the pages by title + « Toutes les pages »`

Le menu « Pages » de l'en-tête est le raccourci vers une page : il doit les lister par titre et se refermer correctement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le bouton ouvre `#pages-pop` (`aria-expanded="true"`) ; les entrées sont `Carnet de notes`, `Sources` ; un clic ouvre la page, ferme le menu et marque le bouton `aria-current="true"` ; `#pages-all` sélectionne l'onglet Pages ; un clic dans le chat ferme le menu.
- **Données** — les deux pages par `/api/pages` simulé.
- **Limites** — le test attend un tick pour le fetch de la page, pas la liste ; tout gestionnaire de clic qui ferme le menu passe la vérification du clic à l'extérieur.
</details>

### `folded rail : only « › » and « + », no session list`

Le rail replié doit libérer la largeur : une liste de sessions encore visible mangerait la place qu'il doit rendre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après `#rail-collapse` : `data-rail="collapsed"`, `#session-list` caché, `#rail-collapse` et `#new-session` visibles, le libellé du « + » en `display: none` ; ouvrir la galerie le garde replié, fermer le panneau remontre la liste.
- **Données** — un `<li>` de session écrit dans la liste.
- **Limites** — seulement le `display` calculé ; le repli via le panneau n'est essayé qu'avec la galerie.
</details>

### `every tab has a × (out of the Tab order : Suppr closes the focused tab) ; closing the active one shows its right neighbour, else its left ; the last closes the panel ; middle-click too`

Fermer des onglets est un geste constant : un mauvais voisin après fermeture, ou une × dans l'ordre de tabulation, rend le panneau pénible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — libellés `Galerie`, `work`, `Vidéos`, `Terminal`, `Pages`, `Terminal 2` ; chaque `.tab-close` est un bouton en `tabIndex -1` au libellé `Fermer l'onglet …`, celle du terminal titrée `Fermer (arrête ce terminal)` ; fermer le dernier onglet actif montre `pages`, celui du milieu son voisin de droite, un onglet inactif ne déplace rien ; le clic du milieu ferme ; tout fermer cache `#side-panel` ; le menu Galerie le fait revenir.
- **Données** — onglets ouverts par `openPanel` ; pas de `terminal.js`, l'onglet terminal n'est que son en-tête.
- **Limites** — seules quelques × sont cliquées ; le clic du milieu est un `auxclick` envoyé, pas un vrai pointeur.
</details>

### `keyboard in the tab row : one Tab stop (the tab shown), ← → Début Fin move along, Entrée shows, Suppr closes`

Qui travaille au clavier doit atteindre, parcourir et fermer les onglets sans la souris.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — seul l'onglet affiché a `tabIndex 0` ; → depuis le dernier revient à `Galerie` sans changer l'onglet sélectionné ; Fin, ←, Début déplacent le focus ; un clic sélectionne `work` ; Suppr ferme l'onglet qui a le focus et le donne à son voisin ; Alt+← sur un onglet n'est pas bloqué.
- **Données** — des `KeyboardEvent` synthétiques sur l'onglet qui a le focus.
- **Limites** — Entrée est jouée par `click()`, pas par une touche ; Alt+← vérifie seulement qu'il n'est pas avalé.
</details>

### `keyboard in the tab row and a terminal : Suppr or Entrée onto a terminal keeps the focus on the row ; a mouse click gives it to the terminal`

Sans lui, une touche destinée à la rangée d'onglets pourrait atterrir dans un shell en cours.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — ouvrir le terminal donne le focus à `.xterm-helper-textarea` ; Suppr ou un clic clavier (`detail: 0`) vers l'onglet Terminal laissent le focus sur la rangée ; un clic souris (`detail: 1`) le donne au terminal ; `#term-stop` ajoute une remise à zéro.
- **Données** — le vrai `terminal.js` avec des doublures du `Terminal` de xterm, de `FitAddon`, de `ResizeObserver`.
- **Limites** — « souris » se lit dans `detail` ; ni WebSocket ni shell derrière le terminal.
</details>

### `tab row cut : the cut edge says so (tabs.css fades it), none when everything shows`

Quand les onglets dépassent la place, la personne doit voir qu'il en reste de cachés d'un côté.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `data-cut` vaut `''`, `end`, `start end`, `start` pour les positions (0, 400, 400), (0, 400, 900), (200, 400, 900), (500, 400, 900) ; `tabs.css` contient une règle `mask-image` pour chaque valeur.
- **Données** — `scrollLeft`, `clientWidth`, `scrollWidth` posés à la main, puis un événement `scroll`.
- **Limites** — le CSS est cherché comme texte : que le fondu soit dessiné, et où, n'est pas vu.
</details>

### `« + » : the search field focused ; animations recent first then pages, the open ones marked ; ↑ ↓ Enter opens ; Escape closes ; then a new tab of each view`

« + » sert à ouvrir un nouvel onglet : la liste doit être dans un ordre utile et marcher au clavier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le sélecteur s'ouvre avec le focus dans `#tabs-search` ; les lignes sont `titre-nitrites (ouvert)`, `echelle-nitrites`, `logo-intro`, `Carnet de notes`, `Sources`, `Galerie`, `Fichiers`, `Vidéos`, `Nouveau terminal`, `Pages` ; `NITR` garde les deux nitrites en tête ; ↓ puis Entrée ouvre `echelle-nitrites` ; Échap rend le focus à `#tabs-add` ; deux « Nouveau terminal » donnent `Terminal`, `Terminal 2` ; un onglet de page prend son titre.
- **Données** — trois animations datées d'il y a 1 min, 1 h, 2 h ; les deux pages.
- **Limites** — le filtre ne vérifie que les deux premières lignes ; la recherche n'a pas d'accent, l'oubli des accents n'est pas essayé.
</details>

### `« ⌄ » : every open tab, the active one marked, each with its × ; a click shows it`

Quand la rangée est coupée, « ⌄ » est la seule liste complète des onglets.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — en-tête `Onglets ouverts (3)` ; lignes `Galerie`, `Terminal`, `Fichiers · work`, la troisième `aria-current="true"` ; une × retire sa ligne et laisse la liste ouverte ; un clic sur une ligne ferme la liste et montre cet onglet.
- **Données** — un terminal et un onglet Fichiers ouverts.
- **Limites** — une × cliquée sur trois.
</details>

### `a reload : the open tabs and the active one come back (this browser's localStorage) ; nothing saved, Galerie alone`

Un rechargement ne doit pas jeter les onglets que la personne a arrangés.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans rien de rangé, un seul onglet Galerie ; après Fichiers, `logo-intro`, un terminal : une nouvelle page retrouve `gallery`, `files`, `animation`, `terminal`, `logo-intro` actif avec `aria-selected="true"`.
- **Données** — la chaîne `anim-studio.tabs` de la première fenêtre copiée dans la seconde.
- **Limites** — le stockage est une chaîne copiée entre deux fenêtres jsdom : un stockage bloqué ou un ancien format n'est pas essayé ici.
</details>

### `tab row cut : what still shows of the tab cut at each edge is hidden whole, the fade after it (« lls × » past a fixed fade, then a lone « × » inside a fade as wide as it)`

À 900 px, la rangée d'onglets montrait « lls × », la fin d'un onglet coupé, au-delà de son fondu fixe de 1,5rem ; puis, à 900 et 1440 px, un « × » seul à moitié fondu, le fondu finissant pile où finissait ce ×.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — rangée de x 100 à 400, onglets placés à la main : `--cut-start` vaut `50px` et `--cut-end` `30px` (ce qui se voit encore de chaque onglet coupé), `data-cut` vaut `start end`, « +2 » ; les trois masques de tabs.css sont transparents jusqu'à `--cut-start` / `--cut-end` et opaques dès `max(--cut-*, --fade)` (l'ancienne règle, « fondu finissant à `--cut-*` », échoue).
- **Données** — `getBoundingClientRect` et tailles de défilement remplacés sur la vraie rangée.
- **Limites** — jsdom ne dessine rien : que le masque cache ces pixels relève de la suite navigateur `layout` (captures étroites).
</details>
