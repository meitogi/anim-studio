> English : [screens.md](screens.md)

# Les écrans

L'en-tête, les panneaux, les onglets et les adresses, mesurés dans un vrai navigateur.
Chapitre : [README.fr.md](README.fr.md)

## `test/browser/header.mjs`

Garde l'en-tête utilisable à toutes les largeurs : boutons titrés, rien de coupé à 400 px, Paramètres et Aide atteignables, raccourcis réassignables.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sans token : l'en-tête large et à 400, le menu étroit, les onglets de Paramètres, le badge du token et la ligne Exports, `?` pour Raccourcis, Galerie passée sur Alt+G (conflit avec Fichiers), `,` pour Paramètres, réinitialiser ; les onglets de l'Aide.
- **Vérifie** — les boutons-icônes ont un titre, un svg d'au moins 12 px, une largeur d'au plus 40 px ; à 400, `anim-studio` n'est pas coupé, la page ne s'élargit pas, Aide et Paramètres sont dans le menu étroit ; `#launch-open` a disparu ; le badge ouvre Token et la ligne Exports Notifications ; Alt+G ouvre Galerie, le conflit nomme « Galerie », G n'ouvre plus Galerie, réinitialiser redonne `G` et une table stockée vide ; Lancer est le premier onglet de l'Aide, au moins 30 bibliothèques, `three` avec une version `0.x.y` et `MIT`, chaque lien de l'Aide s'ouvre dans un nouvel onglet.
- **Données** — le studio qui tourne ; écrit la clé `anim-studio.shortcuts` du localStorage du navigateur, effacée à la fin.
- **Limites** — le seuil de 30 bibliothèques et la ligne `three` sont écrits dans la suite ; seuls G et Alt+G sont essayés ; le contenu de l'onglet Notifications n'est pas lu.
</details>

## `test/browser/layout.mjs`

Parcourt chaque panneau comme une personne — fenêtre du token, carte de résultat, panneau latéral, séparateur, suppression, feuille étroite, `@` par glisser-déposer — et mesure l'alignement.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un `/` neuf : un faux token tapé puis « Plus tard » ; une réponse injectée par le `receive` de la page avec une carte de résultat ; « Ouvrir à côté » ; le séparateur tiré à x = 560 ; une animation et un envoi supprimés ; la feuille et le tiroir étroits ; une carte et un dossier déposés sur le chat ; puis chaque contrôle de chaque vue mesuré, large et étroit, clair et sombre.
- **Vérifie** — badge `absent` et la ligne d'erreur ; le bouton de carte `Ouvrir à côté ›`, aucun `<a>` dans les messages ; le panneau grandit de plus de 100 px et garde sa largeur ; l'animation supprimée quitte la grille et le disque, `exemple` intact ; pas de suppression sur `package.json`, `.claude`, `node_modules`, `animations` ; la zone de saisie lit exactement `@animations/exemple/ @animations/ @videos/ ` ; rangées alignées et contrôles centrés à 1 px près.
- **Données** — le studio qui tourne ; copie `exemple` en `a-supprimer` et écrit `uploads/a-supprimer.txt` dans `work/`, puis supprime les deux ; les découpes vont dans `.tmp/proofs/align`.
- **Limites** — un contrôle qui n'est plus à l'écran est seulement noté (« not on screen ») : un bouton disparu passe ; au plus trois boîtes par rangée et quarante contrôles par conteneur sont mesurés ; les dépôts sont des événements `DataTransfer`, pas un vrai glisser.
</details>

## `test/browser/views.mjs`

Garde les quatre façons d'afficher un panneau : à côté du chat, « En grand », rail replié, tiroir à 400 px.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un `/` neuf : le rail replié puis déplié, Galerie à côté ; Galerie, Fichiers, Aperçu avec Réglages et la page `exemple` à côté, « En grand », puis à 400 ; le menu « Pages » large et étroit ; deux onglets de page, basculer, en fermer un.
- **Vérifie** — le rail replié cache la liste des sessions et montre `›` et `+` ; à côté, le panneau prend 80 % de la largeur au plus ; « En grand », au moins la largeur de la page moins 2 px, chat et rail cachés ; pas de « En grand » à 400 ; le menu liste `exemple`, et un clic dessus ferme le menu et ouvre le panneau ; revenir garde la même fenêtre de cadre ; un seul onglet de page après fermeture.
- **Données** — le studio qui tourne ; copie la page `exemple` en `pages/sources-test` titrée « Sources », retirée à la fin ; met `anim-studio.panelMode` du navigateur à `beside`, laissé ainsi.
- **Limites** — hors les attentes de contenu (cartes listées, `/ 2.00 s` et un réglage, le cadre de page), seule la géométrie est mesurée : un panneau au mauvais contenu passe ; le cadre gardé prouve qu'il n'a pas été rechargé, pas ce qu'il montre.
</details>

## `test/browser/tabs.mjs`

Garde la rangée d'onglets de la 0.2 : une seule Galerie au départ, les onglets dans l'ordre d'ouverture, le sélecteur « + », la bascule rapide, Retour qui rouvre un onglet fermé.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un `/` neuf : la Galerie du menu, puis trois animations, deux terminaux, deux Fichiers, une page ; « + » avec `nitr` tapé ; la liste « ⌄ » ; six bascules chronométrées entre deux animations ; × sur un onglet d'animation, Retour, la liste des étapes ; « En grand » avec les onglets.
- **Vérifie** — la rangée commence par `gallery:Galerie | animation:nitrites-s01-titre | animation:exemple | animation:nitrites-style-a | terminal:Terminal | terminal:Terminal 2 | files:work | files:animations | page:` ; `exemple` affiche `2.00 s` ; les lignes du sélecteur contiennent `nitr` avec une marque `ouvert` ; chaque bascule peint et reçoit son premier `anim:time` en moins de 300 ms ; après Retour l'URL est `/animation/nitrites-s01-titre`.
- **Données** — le studio qui tourne avec `nitrites-style-a` dans `work/` ; n'écrit rien dans `work/`, efface les onglets enregistrés du navigateur (`anim-studio.tabs`) et les étapes.
- **Limites** — 300 ms est une borne absolue, une machine chargée la rate ; la séquence est un préfixe, des onglets en plus après la page passent ; la liste « ⌄ » est lue, pas comparée, et « En grand » attend seulement le panneau large.
</details>

## `test/browser/urls.mjs`

Garde les adresses du studio fiables : Précédent et Suivant rendent le défilement et la carte, un rechargement garde « En grand », Alt+flèches change de panneau.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — copie `exemple` en `urls-01` … `urls-40`, puis `/galerie` : défiler jusqu'à `urls-30`, ouvrir, Précédent, Suivant ; recharger `/animation/exemple?grand` ; `/page/exemple` dans un second onglet ; Alt+← et Alt+→ entre `/galerie` et `/pages`, puis Alt+← dans la zone de saisie.
- **Vérifie** — au moins 41 cartes ; le défilement rendu à 4 px près et `urls-30` sélectionnée et visible après Précédent ; l'URL `/animation/urls-30` après Suivant ; le lien « nouvel onglet » de la vue rechargée pointe sur sa propre adresse avec `target=_blank` ; après rechargement l'URL garde `grand` et l'horloge lit `/ 2.00 s` ; le second onglet atteint `page:exemple` pendant que le premier reste sur `/galerie` ; Alt+← dans la zone de saisie laisse le chemin sur `/pages`.
- **Données** — 40 copies dans le vrai `work/animations`, retirées à la fin.
- **Limites** — les copies sont faites avant que le nettoyage soit armé : une copie qui échoue à mi-chemin laisse des dossiers ; l'état du second onglet est lu, pas sa page peinte.
</details>

## `test/browser/contrast.mjs`

Garde chaque texte et chaque contrôle lisibles en clair et en sombre : un changement de couleur qui passe sous les rapports de contraste échoue ici.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` à 1440, clair puis sombre : Galerie, Aperçu d'`exemple`, Fichiers, Terminal, Pages, les onglets de Paramètres et d'Aide, la boîte de confirmation, le panneau Exports, le menu étroit ; un parcoureur injecté dans la page mesure chaque élément visible.
- **Vérifie** — texte à 4,5 : 1, texte courant à 7 : 1, bords des contrôles à 3 : 1 sur ce qui est derrière ; les variables de couleur : `--accent` 3 : 1 sur `--panel` et `--bg`, `--fg` 7 : 1 et `--muted` 4,5 : 1 sur les deux, `--line-strong` (sinon `--line`) 3 : 1, `--panel` contre `--bg` 1,04, `--hover` contre `--panel` 1,08, `--accent-fg` sur `--accent` 4,5 ; chaque échec listé.
- **Données** — le studio qui tourne, sans token ; écrit ses mesures dans `.tmp/proofs/contrast/<label>.json` (`<label>` vient de `--set label=`, `run` par défaut ; `PROOFS` remplace le dossier).
- **Limites** — la scène, le terminal, les cadres, vidéos, canvas, svg et vignettes sont exclus ; contrôles désactivés et texte sur image ignorés ; seuls les états listés sont visités (pas Vidéos, pas de carte de question).
</details>

## `test/browser/polish2.mjs`

Garde les boîtes de dialogue sans débordement à 1280×720 et 1440×900, chaque onglet de vue fermable, et la pastille volante de l'export qui arrive.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` clair et sombre : Paramètres, Aide, la boîte de confirmation, le panneau Exports, Galerie, le terminal, Aperçu ; les zones défilantes de chaque dialogue à deux tailles ; puis le × de Fichiers, Vidéos, Terminal et Pages ; le vol d'un export capturé à 0, 200 et 440 ms, les tâches annulées.
- **Vérifie** — aucune zone défilante ne déborde (sauf le corps de l'onglet Bibliothèques, en vertical, et celui de Raccourcis à 720 px de haut) ; la liste d'onglets reste visible ; un dialogue garde une largeur sur tous ses onglets ; chaque onglet de vue a son × et celui du terminal dit `Fermer (arrête ce terminal)` ; fermer revient à Galerie ; la pastille volante disparaît.
- **Données** — le studio qui tourne, sans token ; lance trois exports d'`exemple` dans le format choisi à l'écran (MP4 sauf changement) et annule ceux en cours.
- **Limites** — la première étape ne fait que des images (chaque dialogue, onglet et vue est attendu, aucune image n'est comparée) ; l'étape du vol échoue maintenant si l'export n'a mis aucune tâche en file ou une tâche aussitôt en échec (pas rejouée depuis : le navigateur de l'agent n'ouvre pas l'origine du studio) ; les exceptions sont fixées par nom d'onglet ; avec `phase=before` les étapes de fermeture et de vol ne tournent pas.
</details>

## `test/browser/walk-fixes.mjs`

Fige les corrections trouvées par le parcours expert : ordre des bibliothèques, noms de projets entiers, fichiers de Claude repliés, en-tête étroit, touches tapées dans un champ.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — Aide › Bibliothèques ; les boutons de projet du rail au survol et au Tab ; `/fichiers/?racine=claude` ; l'en-tête à 400 ; `/animation/exemple?grand` avec Réglages ; la tête de Galerie ; le transport d'Aperçu (lecture, clic, Espace, ArrowRight) ; l'ordre de Tab ; `G` tapé dans la recherche de Pages, l'éditeur, une page, la zone de saisie, puis hors d'un champ.
- **Vérifie** — les premières bibliothèques sont `three, gsap, pixi.js, lottie-web, d3`, `@fontsource/` à la fin ; boutons de projet à opacité 0 au repos, 1 au survol et au Tab ; la liste de Claude commence par `CLAUDE.md`, `memory`, puis les fichiers techniques repliés ; l'en-tête tient en 400 px ; Espace après un clic sur l'image met en pause ; Tab depuis la zone de saisie arrive sur `Joindre` ; `G` n'ouvre Galerie qu'hors d'un champ.
- **Données** — le studio qui tourne, sans token ; rien n'est enregistré.
- **Limites** — l'ordre des bibliothèques est écrit dans la suite : une mise à jour de la boîte à outils la fait échouer sans défaut ; les tolérances (4 px, 8 px) sont fixes ; un nom coupé est repéré par `scrollWidth` seulement.
</details>
