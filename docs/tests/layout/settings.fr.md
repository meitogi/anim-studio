> English : [settings.md](settings.md)

# `test/layout/settings.test.mjs`

Paramètres : la fenêtre du token, Raccourcis, Notifications, et comment on y arrive. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/settings.test.mjs`

Écran dans jsdom : le vrai `index.html` avec les scripts de la page `shortcuts.js` et `settings.js`, et `copy.js` avec `app.js` sauf quand un test les laisse de côté ; `fetch` ne répond que `/api/token`, le WebSocket est une doublure, `dialog.close()` une petite cale.

### `token : no token on load opens Paramètres › Token ; « Plus tard » closes ; the badge reopens it on Token`

Sans token le studio ne peut pas parler à Claude : la personne doit arriver là où le coller, et savoir y revenir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/api/token` qui répond `absent` : `#settings` ouvert sur le seul onglet `token`, titre `Paramètres`, badge `Pas de token` ; « Plus tard » ferme ; depuis Raccourcis, le badge rouvre sur `token` avec le focus dans `#token-input`.
- **Données** — `/api/token` simulé.
- **Limites** — « ouvert » est l'attribut (jsdom n'a pas de dialogue modal) ; la vérification tourne après un tick de 10 ms.
</details>

### `token : a valid token does not open it on load`

Une fenêtre qui surgit à chaque chargement sur un studio qui marche serait gênante.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/api/token` qui répond `valid` : le dialogue n'est pas ouvert.
- **Données** — un token valide daté de maintenant.
- **Limites** — une seule vérification négative après un tick : si la réponse arrivait plus tard, le test passerait quoi que fasse le code.
</details>

### `header : Aide and Paramètres as icons with their name ; both in the narrow menu ; no « Lancer / mettre à jour » in the menu`

Aide et Paramètres doivent rester accessibles à toutes les largeurs, et leurs icônes garder un nom pour les lecteurs d'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas de `#launch-open`, aucune entrée de menu contenant `Lancer` ; l'en-tête large tient deux boutons-icônes nommés `Aide` et `Paramètres` (un `svg`, pas de texte, `title` = le nom), après `exports` et avant `token-badge` ; le menu étroit liste `Aide`, `Paramètres` ; son Paramètres ouvre le dialogue sur `token`.
- **Données** — la page sans `app.js`.
- **Limites** — aucune feuille de style chargée : ce qui s'affiche vraiment à chaque largeur n'est pas vu ; l'ordre est celui du DOM.
</details>

### `notifications : the switch lives in Paramètres › Notifications ; the Exports popover links to it`

L'interrupteur des notifications doit se trouver là où la bulle Exports envoie les gens.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `#notify-switch` est dans le panneau de l'onglet `notify`, pas dans `#exports-pop` ; `#exports-notify` ferme la bulle et ouvre Paramètres sur le seul `notify`.
- **Données** — la page sans `app.js`, la bulle affichée par le test.
- **Limites** — la place de l'interrupteur seulement ; qu'il marche, c'est `notify.test.mjs`.
</details>

### `raccourcis : every action listed with its key and scope ; history keys read-only`

La liste Raccourcis est le seul endroit où apprendre les touches : elle doit toutes les contenir, et ne pas proposer de changer celles du navigateur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les identifiants des lignes sont ceux de `SHORTCUTS`, dans l'ordre ; `search` affiche `/`, `second-next` `Maj + →` ; la portée de `play-pause` est `Aperçu ouvert` ; la ligne `back` n'a pas de bouton et affiche `Alt + ←` ; le « Par défaut » de `gallery` est désactivé.
- **Données** — `SHORTCUTS` de `web/shortcuts.js`, la liste qu'utilise la page.
- **Limites** — une seule cellule de portée comparée ; les libellés des autres lignes ne le sont pas.
</details>

### `raccourcis : click, press the new key : taken, stored, shown ; « Par défaut » puts it back`

Changer une touche doit prendre à la première frappe et survivre à un rechargement, sinon la personne ne peut pas compter dessus.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — cliquer la touche de `gallery` affiche `Appuie sur une touche` (`aria-pressed="true"`) ; Maj seule est avalée et l'attente continue ; Alt+G (touche `©`, code `KeyG`) affiche `Alt + G`, range `{ gallery: 'Alt+G' }` et `keyFor('gallery')` vaut `Alt+G` ; « Par défaut » redonne `G` et range `{}`.
- **Données** — des événements clavier synthétiques, un stockage vide.
- **Limites** — qu'Alt+G lance ensuite l'action, c'est `shortcuts.test.mjs`.
</details>

### `raccourcis : a key already held is refused, naming the action that holds it ; « Échanger » swaps the two`

Une touche donnée deux fois rendrait une action inaccessible ; la personne doit savoir laquelle et se voir proposer l'échange.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `g` pour `files` affiche exactement `G est déjà pris par « Galerie ». Choisis une autre touche, ou échange : « Galerie » prendra F. Échanger` en alerte, `files` reste `F` ; « Échanger » donne `files` `G`, `gallery` `F`, le focus sur la touche de `files` ; Alt+← affiche `Alt + ← est réservé à « Précédent » (la navigation du navigateur) : choisis une autre touche.` sans bouton d'échange.
- **Données** — des événements clavier du `press()` du test.
- **Limites** — l'échange se lit sur les deux libellés, pas dans le stockage.
</details>

### `raccourcis : Échap cancels the wait, the dialog stays ; « Tout remettre par défaut »`

Échap doit annuler seulement l'attente de touche, pas fermer Paramètres ; un bouton doit défaire toutes les modifications.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — Échap pendant l'attente : `videos` revient à `V`, plus enfoncé, dialogue ouvert ; après `videos` B et `pages` J, « Tout remettre par défaut » redonne `V`, `P` et range `{}`.
- **Données** — des événements clavier, un stockage vide.
- **Limites** — le stockage n'est lu qu'après la remise à zéro, pas après Échap.
</details>

### `keys : « , » opens Paramètres, « ? » its Raccourcis ; ← → move between tabs`

Au clavier, on arrive à Paramètres et à la liste des touches sans la souris.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `,` est avalée et ouvre sur `token` ; `?` ouvre sur `shortcuts` ; → sur la liste des onglets donne `notify`, `storage`, `token` (en boucle), ← revient à `storage`.
- **Données** — des événements clavier sur le corps de la page et sur la liste des onglets.
- **Limites** — les noms d'onglets seulement, pas le contenu des panneaux.
</details>
