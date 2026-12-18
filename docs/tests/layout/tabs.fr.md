> English : [tabs.md](tabs.md)

# `test/layout/tabs.test.mjs`

Les onglets du panneau latéral comme état, et les étapes du panneau derrière Précédent / Suivant. Chapitre : [README.fr.md](README.fr.md)

## `test/layout/tabs.test.mjs`

Unitaire : `createTabs`, `longTitle`, `viewOf` et `ago` importés de `web/tabs.js` dans Node, sans DOM ; une petite aide `panel()` enregistre une étape à chaque déplacement, comme le fait la page.

### `open : a new tab each time for Galerie, Fichiers, Vidéos, Pages, Terminal ; an animation, a page, a file focus the tab they have`

Ouvrir une animation déjà ouverte doit aller à son onglet, pas empiler un doublon ; une vue comme Galerie peut en avoir plusieurs.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — titres `Galerie`, `molecule-3d`, `Terminal`, `Terminal 2`, `work`, `uploads`, `Galerie` ; la même animation, la page `quiz` ou la même clé d'éditeur rendent le même objet d'onglet et l'activent, `claude:CLAUDE.md` en reçoit un autre ; `viewOf` donne `preview`, `page:quiz`, `terminal` ; `longTitle` donne `Fichiers · uploads` ; `latest('gallery')` suit le dernier activé.
- **Données** — des clés et titres en littéraux.
- **Limites** — les champs d'état des onglets ne sont pas vérifiés ici.
</details>

### `Terminal numbering : the first name no open terminal has`

Deux terminaux du même nom seraient impossibles à distinguer, et les numéros ne doivent pas grimper sans fin.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `Terminal`, `Terminal 2` ; le premier fermé, un nouveau s'appelle `Terminal` ; un de plus s'appelle `Terminal 3`.
- **Données** — des onglets en mémoire.
- **Limites** — les terminaux seulement ; la numérotation après un rechargement n'est pas essayée.
</details>

### `close : the active tab gives way to its right neighbour, else its left ; another closes without moving ; the last leaves none`

Après une fermeture, le panneau doit montrer un voisin logique, jamais un onglet au hasard.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — fermer `files` actif montre `videos` (à droite) ; fermer `pages` actif, le dernier, montre `videos` (à gauche) ; fermer un onglet inactif garde `videos` ; la dernière fermeture laisse `null` et `[]` ; `close('t99')` vaut `null`.
- **Données** — quatre onglets.
- **Limites** — un identifiant inconnu comme seul cas d'erreur.
</details>

### `reload : the open tabs and the active one come back ; a terminal comes back fresh, its title kept`

Un rechargement garde l'animation à sa seconde et avec son fond ; un terminal ne peut pas revenir, il repart vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après un aller-retour en JSON : titres `Galerie`, `exemple`, `Terminal`, `videos`, l'animation active avec son état `{ t: 1.5, paused: true, background: 'black' }`, l'état du terminal `{}`, l'endroit de Fichiers `{ root: 'work', path: 'videos', kind: 'dir' }` ; un nouvel onglet reçoit un identifiant neuf ; des déchets (`null`, `{ id: 3 }`, un type inconnu) donnent une liste vide.
- **Données** — `saved()` passé par `JSON.stringify` / `JSON.parse`, un objet de déchets.
- **Limites** — aucun onglet valide mêlé aux déchets : la récupération partielle n'est pas montrée.
</details>

### `steps : tab opened, switched, closed, a Fichiers folder, en grand, the panel closed ; the same place twice is one step`

Précédent doit compter comme un déplacement ce que la personne voit comme tel — et seulement cela.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le même endroit deux fois ne fait pas d'étape ; après les déplacements `cur()` vaut 7, `steps(-1)` liste `Galerie`, `Fichiers · uploads` ×3, `Fichiers · work`, `molecule-3d`, `Galerie`, la plus proche d'abord ; `steps(-1, 3)` en a 3 ; rien en avant ; `step(1)` est l'animation.
- **Données** — l'aide `panel()` ; le dossier et le titre de Fichiers posés par le test, comme le fait `files.js`.
- **Limites** — `record` est appelé par l'aide, pas par la page ; « en grand » apparaît avec le même titre que l'étape d'avant.
</details>

### `Back to a closed tab reopens it at its former position, with its last state ; Forward after it`

Un onglet fermé par erreur revient là où il était, à la même seconde, en appuyant sur Précédent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — fermer `molecule-3d` ne fait pas d'étape ; `steps(-1)` donne `molecule-3d` (fermé) puis `Galerie` ; `go(1)` le rouvre entre Galerie et Terminal, actif, état `{ t: 2.5, background: 'green' }` ; `go(2)` montre le terminal.
- **Données** — des onglets en mémoire, l'aide `panel()`.
- **Limites** — une réouverture après un rechargement n'est pas essayée.
</details>

### `a closed terminal : its step is skipped both ways, and not listed`

Le shell d'un terminal fermé n'existe plus : Précédent ne doit pas proposer de le rouvrir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une fois le terminal fermé : `target(-1)` saute à 0, `steps(-1)` ne contient que `Galerie` ; `go(1)` répond `dead: true` et le terminal ne revient pas ; Suivant le saute jusqu'à l'étape Fichiers.
- **Données** — des onglets en mémoire, l'aide `panel()`.
- **Limites** — le Précédent du navigateur est simulé en appelant `go` ; aucun message à la personne n'est vérifié.
</details>

### `a session change is no step : the place has no session in it`

Changer de conversation ne doit pas remplir Précédent d'étapes qui ne changent rien au panneau.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un second `move()` au même endroit renvoie `false`, `cur()` inchangé, aucune étape avant.
- **Données** — des onglets en mémoire, l'aide `panel()`.
- **Limites** — l'aide ne passe jamais de session : le test ne peut pas échouer si une session entrait dans l'endroit.
</details>

### `a new step after going back drops the ones ahead ; seat puts a reloaded entry at its index`

Précédent puis un nouveau déplacement doit se comporter comme dans un navigateur ; après un rechargement Précédent doit encore mener quelque part.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — retour à 0 puis un nouvel onglet : `cur()` 1, rien en avant ; un rechargement placé à l'entrée 4 : `cur()` 4, Précédent vers 3, aucune étape listée ; avec le journal gardé : `cur()` 1, Précédent vers 0.
- **Données** — `journal()` passé par un aller-retour JSON, pas par `sessionStorage`.
- **Limites** — le sens des booléens de `seat(4, true, false)` n'est pas montré ; le chemin du stockage lui-même ne tourne pas.
</details>

### `ago : minutes, hours, hier, a weekday, then a date`

La liste « + » dit l'âge de chaque animation, en mots qui se lisent d'un coup d'œil.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis un maintenant fixe : 5 min → `5 min`, 3 h → `3 h`, 30 h → `hier`, 3 jours → un mot terminé par `.`, 30 jours → des chiffres puis un mot.
- **Données** — des horodatages tirés de `Date.UTC(2026, 11, 9, 12)`.
- **Limites** — les deux derniers vérifient une forme, pas le jour ni la date ; la langue du runtime n'est pas fixée.
</details>
