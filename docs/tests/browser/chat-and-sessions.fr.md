> English : [chat-and-sessions.md](chat-and-sessions.md)

# Chat et sessions

Le chat, le rail des sessions, les projets, les fichiers de Claude et le badge du token, dans un vrai navigateur.
Chapitre : [README.fr.md](README.fr.md)

## `test/browser/activity-page.mjs`

Montre la bande d'activité, l'alerte de contexte et les pastilles d'usage telles qu'elles s'affichent : une régression de mise en page se voit sur les images.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sans token : messages utilisateur, réponse, contexte et activité injectés par le `receive` de la page (rien n'atteint un serveur) ; la bande ouverte ; contexte à 84 % avec un compactage, « Nouvelle session » cliqué ; les pastilles contexte, limites et cache ouvertes à quatre tailles, puis un cache expiré.
- **Vérifie** — la bande `#activity` est affichée, et l'alerte `#context-warning` à 84 %. Le reste, ce sont des images, jugées à l'œil.
- **Données** — le studio qui tourne ; de faux messages seulement, rien d'écrit.
- **Limites** — une bande au mauvais nombre de lignes, ou une jauge qui ne lit pas 46 %, passe ; les bulles des pastilles ne sont pas lues du tout.
</details>

## `test/browser/background.mjs`

Garde trois sessions au travail en même temps : chacune écrit dans son propre chat, une question attend, une quatrième est refusée en gardant le texte.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sur la pile avec le faux API : les sessions A et B écrivent (`SLOW-<tag>`), la vue bascule entre elles ; `ASK` dans une troisième ; `SLOW-E` quand trois tournent ; la question répondue ; une réponse fait monter une ligne en tête.
- **Vérifie** — la ligne de A est `running` pendant que B tourne ; les mots de A augmentent quand elle est affichée et aucun mot `B-` n'arrive dans le chat de A, et inversement ; la ligne de la question lit `waiting` ; le message de plafond `Claude travaille déjà dans 3 sessions`, la zone garde `SLOW-E`, pas de quatrième session dans l'URL ; ouvrir une ligne ne bouge rien dans le rail, et la ligne qui a répondu passe en tête.
- **Données** — la pile avec `test/compose.mock.yaml` (le faux API scripté) ; un faux token envoyé quand le serveur n'en a pas ; les sessions lancées restent comme transcriptions.
- **Limites** — les mots sont comptés, une réponse qui ne finit jamais ne se voit pas ; la vidéo enregistrée n'est pas vérifiée ; le plafond est vérifié une fois.
</details>

## `test/browser/delete-sessions.mjs`

Prouve qu'une session supprimée disparaît vraiment du disque — une seule, plusieurs par sélection, ou un projet avec ses sessions — et rien d'autre.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un `/` neuf : le `⋯` d'une ligne › `Supprimer…` ; `Sélectionner`, une case, Maj+clic, le `Supprimer` de la barre ; un projet `Jetable projet` avec deux sessions, supprimé avec sa case cochée. OK à chaque fois.
- **Vérifie** — la confirmation lit `Supprimer la session « Jetable 1 » ?` avec « définitif » ; la ligne et son `<id>.jsonl` disparaissent, « Jetable 2 » reste ; la barre lit `3 sélectionnées`, puis `4 sélectionnées` une fois « Jetable 2 » cochée, et la confirmation lit `Supprimer 4 sessions ?` avec « définitif » et « Jetable 3 » ; la case du projet est décochée par défaut et lit `Supprimer aussi ses 2 sessions (historique effacé)` ; le projet quitte `/api/projects`.
- **Données** — `claude/projects/-work` avec au moins une vraie transcription ; en écrit des copies nommées `Jetable n` et un projet `Jetable projet` (par l'API de la page), et les supprime.
- **Limites** — seul `-work` est fouillé pour les restes ; un échec laisse des sessions `Jetable n` ; l'étape de sélection ne supprime « Jetable 2 » (4 sélectionnées) que si la première a tourné dans le même processus, sinon 3.
</details>

## `test/browser/mentions.mjs`

Garde les mentions `@` dans la vraie page : la liste trouve d'abord les dossiers, y descend, et les pastilles du chat ouvrent ce qu'elles nomment.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sans token : un envoi semé ; `Reprends le titre de @nitr` tapé, ArrowDown ; la ligne du dossier de l'animation cliquée ; un message utilisateur avec quatre chemins `@` (un inconnu) et une réponse avec deux chemins et un dans du code, injectés par `receive`, la pastille de l'animation cliquée.
- **Vérifie** — la recherche trouve `animations/nitrites-s01-titre` ; la première ligne est un dossier, et son dossier passe avant `exports/nitrites-s01-titre.webm` (si listé) ; la liste étroite reste dans la fenêtre ; la zone de saisie finit par `@animations/nitrites-s01-titre/` et la liste montre `animations/nitrites-s01-titre/index…` ; trois pastilles côté utilisateur et deux côté réponse, `@inconnu/rien.png` reste du texte et le code n'est pas vide ; la pastille ouvre Aperçu (panneau latéral affiché, onglet `preview`).
- **Données** — `work/animations/nitrites-s01-titre/` ; écrit `uploads/note de tournage.txt`, qui reste.
- **Limites** — les pastilles sont comptées, leurs chemins ne sont pas comparés ; la longueur de la liste n'est pas vérifiée.
</details>

## `test/browser/projects.mjs`

Garde les projets entiers dans la page : groupes du rail, `CLAUDE.md` du projet édité à côté, conflit quand le fichier change sur le disque, le filtre « seulement ce projet ».

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — sème deux projets et y déplace trois sessions ; le rail et le bandeau du projet ; l'éditeur de `CLAUDE.md`, le fichier réécrit derrière lui, « Recharger » ; l'éditeur fermé sans enregistrer ; « Déplacer vers… » ; une suppression de projet refusée ; `Uniquement du projet en cours` dans Galerie ; des recherches dans Galerie, Pages, Vidéos.
- **Vérifie** — les groupes lisent `Nitrites (2) | Ultra-transformés (1) | Sans projet…` ; l'éditeur contient `vert sapin` ; le point non enregistré, la barre de conflit, puis `sous-titres` après Recharger ; « Fermer sans enregistrer ? » et le disque sans `Musique` ; le rail replié cache la liste et « Nouveau projet », et la suppression refusée laisse le projet ; une carte avec le filtre ; la recherche `nitrite` montre exactement les cartes qui le contiennent ; `zzz` donne « Aucune animation ne correspond » et « Aucun plan ne correspond ».
- **Données** — `work/` (`videos/nitrites/PLAN.md` attendu, pour l'image Vidéos) ; crée les deux projets, y déplace des sessions, écrit `projects/nitrites/CLAUDE.md` (réécrit puis restauré) et étiquette `nitrites-s01-titre` ; ils restent.
- **Limites** — le menu de déplacement est rendu, pas comparé ; le compte d'une carte ne vaut que pour ce semis ; le texte du refus et les résultats des recherches Pages et Vidéos ne sont pas vérifiés ; un échec au milieu du conflit laisse la ligne `sous-titres` dans le fichier.
</details>

## `test/browser/folders.mjs`

Garde les deux racines de Fichiers justes : « Mes fichiers » sans la plomberie, la maison de Claude avec sa mémoire, et `@` qui atteint « Tes consignes ».

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` puis Fichiers : l'interrupteur des fichiers cachés, `Claude` déplié, `memory/MEMORY.md` et `CLAUDE.md` ouverts ; `Relis @consig` et un `@` seul tapés.
- **Vérifie** — les racines `Mes fichiers / Claude`, la première ouverte ; `.claude`, `.env`, `package.json`, `node_modules`, `.anim-studio` et les fichiers de verrou cachés alors que `animations`, `exports`, `pages`, `uploads`, `videos` s'affichent, `.claude` montré avec l'interrupteur ; ni suppression ni `@` au premier niveau de Claude, suppression possible sur les fichiers de mémoire ; `MEMORY.md` contient `vert sapin` sous `claude/memory/MEMORY.md` ; `CLAUDE.md` contient `Mes consignes` ; `@` propose « Tes consignes » et « Mémoire de Claude ».
- **Données** — écrit (écrase) deux notes de mémoire, `MEMORY.md` et `couleurs.md`, dans `claude/memory/` (elles restent) ; lit `claude/CLAUDE.md`.
- **Limites** — la liste des cachés est une liste de noms connus : un nouveau fichier interne qui fuit dans « Mes fichiers » passe ; l'éditeur n'est jamais enregistré et rien n'est supprimé.
</details>

## `test/browser/page-jsdom.mjs`

Fait tourner la page contre la vraie pile et le faux API, sans navigateur : token refusé, réponse en flux, question répondue, Stop, site refusé compté.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — jsdom charge `/` de la pile qui tourne et exécute `app.js` : un faux token soumis, le texte d'expiration du token calculé, un message en flux, `ASK fond` répondu « Noir », `SLOW` arrêté, une seconde session rouverte, un `curl` vers un hôte refusé lancé par `docker compose exec`.
- **Vérifie** — le lien Réseau finit par `:26302/` ; le faux token donne `refused`, un champ vidé, aucun token dans le DOM ; sans expiration, une estimation avec `01/12/2027`, sept jours restants donnent `warn` et `7 j` ; `Réponse simulée` ; « Noir » renvoyé et la carte verrouillée ; `Interrompu.` et plus rien après ; `Session reprise` ; le compteur Réseau au-dessus de 0.
- **Données** — la pile avec `test/compose.mock.yaml` ; le faux token est envoyé à `/api/token` de la pile, et les sessions lancées restent ; `jsdom` pris dans la variable `JSDOM` ; la commande `docker`.
- **Limites** — pas de CSS, pas de mise en page, pas de pixels ; sans docker la dernière étape n'échoue qu'après 15 s, son erreur avalée ; le texte d'expiration est calculé en appelant la fonction de la page, pas par l'API du token.
</details>

## `test/browser/core-page.mjs`

Vérifie le premier écran qu'on rencontre : le badge du token qui dit vrai, le menu, pas de défilement horizontal, et les boutons de la page « Sites autorisés ».

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un `/` neuf : le badge et le menu lus, la largeur vérifiée à 1440 et 400, le rail replié, le tiroir à 400 ; le lien « Sites autorisés » suivi vers le port 26302, son lien retour, chaque ligne de site mesurée. La fenêtre du token fermée par « Plus tard », jamais remplie.
- **Vérifie** — l'état du badge égale celui de `/api/token` et son texte commence par le libellé attendu ; le menu contient Galerie, Fichiers, Sites autorisés, Vidéos, Terminal, et l'en-tête a son bouton Aide ; pas de débordement horizontal à 1440 ni à 400 ; le lien mène à `http://localhost:26302/` (`target` `_blank`), le lien retour mène à `http://localhost:26300/` et lit « Retour au studio » ; les boutons de chaque ligne sur la ligne du nom à 1 px près.
- **Données** — la pile, le token absent ou valide (en lecture seule) ; aucun tour de chat, aucun clic sur « Autoriser ».
- **Limites** — pas rejoué depuis la correction de la ligne du menu (le navigateur de l'agent n'ouvre pas l'origine du studio) ; « Lancer / mettre à jour » vit dans l'Aide, que cette suite ne vérifie que par son bouton ; les ports sont écrits dans la suite ; les titres de session coupés sont comptés, pas vérifiés.
</details>
