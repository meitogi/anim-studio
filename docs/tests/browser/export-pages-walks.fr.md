> English : [export-pages-walks.md](export-pages-walks.md)

# Export, pages et parcours

Les vidéos faites dans le navigateur, les pages de plan, et les parcours d'une version.
Chapitre : [README.fr.md](README.fr.md)

## `test/browser/export-look.mjs`

Mesure ce que le flou de mouvement et « Comme la vidéo » font vraiment à un vrai export, nombres d'images et pas compris.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `nitrites-s01-titre` (8 s) dans Aperçu : WebM, 30 i/s, flou ×4 dans la barre ; « Comme la vidéo » activé, flou ×8, désactivé ; cinq exports WebM (30 i/s sans flou, ×4, ×8 ; 60 i/s sans flou) et une référence à 240 i/s ; ffmpeg sur les fichiers.
- **Vérifie** — la ligne `Flou de mouvement ×4 : l'export prend environ 4 fois plus de temps.` ; au moins 10 images en 2 s, toutes sur la grille 1/30 ; avec ×8 la scène est `data-blurred`, au moins 16 sous-images ; désactivé, l'opacité revient à `1` ; chaque tâche `done` ; nombres d'images 240, 240, 240, 480, 1920 ; pas de 60 i/s entre 15,9 et 17,1 ms.
- **Données** — le studio qui tourne ; écrase `work/exports/nitrites-s01-titre.webm` ; preuves et `measure.json` sous `.tmp/proofs/export-look/` ; ffmpeg sur l'hôte ; jusqu'à 15 min par tâche.
- **Limites** — à chacun des trois instants la bande ×8 doit faire 70 à 115 % de celle de la référence et la nette ≤ 2 px (mesuré le 2026-12-20 : 87, 90, 88 % ; nette 0–1 px) ; ×4 est mesuré, pas vérifié ; le SSIM est seulement affiché (à t = 0,2 s l'image nette ressortait plus proche de la référence, 0,9604 contre 0,9536, avec une bande de 1 px contre 75).
</details>

## `test/browser/queue.mjs`

Garde la file des exports honnête avec de vrais encodages : deux tâches l'une après l'autre, annulation, des fichiers justes, l'interrupteur des notifications.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sans token : des seeks chronométrés dans un cadre placé comme celui de la file ; un WebM de `nitrites-s01-titre`, puis d'`exemple` pendant que le premier encode ; le panneau Exports ; annuler la tâche en attente puis celle en cours ; l'interrupteur Notifications, permission accordée puis refusée (une doublure de `Notification`).
- **Vérifie** — 120 ms au plus par seek ; lignes `waiting` puis `running`, compteur à 2, les deux `done` avec `Enregistré dans /work/exports/`, compteur caché ; VP9 avec alpha, 2 s / 60 et 8 s / 240 images ; images différentes et proches de la scène vivante, SSIM au-dessus de 0,9 ; les deux lignes annulées `Annulé`, plus aucun cadre d'export ; le refus affiche « bloquées par le navigateur », l'interrupteur éteint.
- **Données** — écrit `work/exports/exemple.webm` et `nitrites-s01-titre.webm` ; ffmpeg et ffprobe sur l'hôte.
- **Limites** — la réponse de permission est une doublure, la vraie demande du navigateur n'est pas testée ; la borne de 120 ms dépend de la machine.
</details>

## `test/browser/toast.mjs`

Garde juste l'avis de fin d'export : son texte nomme le fichier, un second export reçoit `-2`, il reste dans une fenêtre étroite, « Voir dans Exports » marche.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — Galerie › `exemple` dans Aperçu, le libellé de la cadence lu ; un export WebM, puis un second une fois le premier avis fermé ; l'avis tenu pour des images à 1440 et 400 ; « Voir dans Exports » ; l'interrupteur des notifications.
- **Vérifie** — `Export terminé : exemple.webm`, puis `Export terminé : exemple-2.webm` ; l'avis étroit à au moins 16 px des bords ; le panneau s'ouvre et l'avis part ; l'interrupteur correspond au choix enregistré et à la permission.
- **Données** — supprime et réécrit `work/exports/exemple*.webm` (WebM seulement : le navigateur de l'agent n'a pas H.264).
- **Limites** — le libellé de la cadence n'est pas comparé ; les fichiers sur disque sont seulement listés dans le résultat, pas vérifiés ; l'état attendu de l'interrupteur est calculé à partir de ce que lit la page, donc un mauvais défaut des deux côtés passe ; le MP4 n'est pas couvert.
</details>

## `test/browser/showcase-export.mjs`

Exporte chaque animation « Vitrine » par la file de la page elle-même, comme une personne, et vérifie que chaque fichier est une vidéo.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/galerie` : chaque animation de la liste ouverte dans Aperçu, WebM, mise en file ; la file interrogée jusqu'à ce que tout soit fini.
- **Vérifie** — au moins autant de lignes que d'animations ; chaque ligne `done` en 60 min au plus ; chaque `work/exports/<name>.webm` existe et ffprobe y trouve un flux vidéo.
- **Données** — les 13 animations de sa liste dans `work/animations` ; écrase leurs WebM ; ffprobe sur l'hôte.
- **Limites** — taille, durée et résolution sont affichées, jamais comparées à l'animation, et le nombre d'images n'est pas lu ; un WebM laissé par une exécution précédente passerait (pas de contrôle de fraîcheur) ; sa liste porte maintenant les mêmes 13 noms que `showcase.mjs` (pas rejouée depuis l'ajout des cinq `ouverture-*` : le navigateur de l'agent n'ouvre pas l'origine du studio).
</details>

## `test/browser/pages-page.mjs`

Garde les pages de plan atteignables : le menu « Pages » ouvre une page dans son onglet, une réponse « Page prête » donne une carte, un clic sur la jauge ouvre l'Aide à sa section.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` : « Pages » › « Toutes les pages » › `exemple` ; une réponse `Page prête : [Carnet de notes](/pages/exemple/)` injectée par `receive` ; contexte à 46 %, la jauge cliquée, l'Aide refermée.
- **Vérifie** — un cadre de page visible pour `exemple` dont l'adresse contient `/pages/exemple/` ; une carte de résultat existe ; après le clic, l'Aide est ouverte sur son onglet « usage » avec `help-context` affichée.
- **Données** — `work/pages/exemple` ; de faux messages seulement.
- **Limites** — les libellés des boutons de la carte sont seulement affichés, pas comparés, et les 46 % de la jauge ne sont pas lus ; la liste des pages n'est pas comparée.
</details>

## `test/browser/page-launch.mjs`

Garde une page de plan capable de lancer une session : son « Lancer » remplit la zone de saisie, n'envoie rien.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/page/lanceur` : de vrais événements souris sur le « Lancer » de la page dans son cadre, à un point fixe ; la page appelle `startSession(prompt)`. L1 depuis une nouvelle session ; L2 après avoir vidé la zone et ouvert la première session du rail (une session avec un id).
- **Vérifie** — la zone de saisie commence par « Décris en une phrase » ; aucun message envoyé ; Stop caché. L2 : toujours vrai 1,5 s après l'affichage de la nouvelle session (le `reset` du serveur est arrivé), sans le brouillon de l'ancienne session.
- **Données** — `work/pages/lanceur/index.html`, écrite pour ce contrôle, non vérifiée par la suite ; sans token.
- **Limites** — le clic est un point fixe en pixels : un changement de mise en page de la page clique ailleurs ; le focus est affiché, pas vérifié ; L2 échoue quand le rail n'a aucune session ; le commentaire dit vérifier que la page liste les animations, ce n'est pas fait.
</details>

## `test/browser/release-walk.mjs`

Le parcours de la version, figé : glisser la frise, fondu et clavier de la rangée d'onglets, titres d'onglets, points non enregistrés, quitter pendant un export, l'échange de raccourcis, la ligne d'installation.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — un départ neuf pour les deux premières étapes : la frise tirée à 75 % ; beaucoup d'onglets puis un clic au milieu ; focus, ArrowRight, Entrée, Suppr sur la rangée ; l'onglet de `nitrites-s01-titre` ; l'éditeur du projet modifié puis rétabli ; un WebM ×4 en cours, puis un `beforeunload` ; F sur Galerie et « Échanger » ; Aide › Lancer.
- **Vérifie** — frise max 2 s, pas 1/30, en pause vers 1,5 s, `image N / 60` cohérent ; la rangée coupée avec un masque, l'onglet actif dans ses bords ; un seul arrêt de Tab ; le libellé de l'onglet égale le `<title>` de l'animation, URL `/animation/<name>` ; le point `CLAUDE.md, non enregistré` ; quitter bloqué seulement pendant l'export ; `F / G` puis `G / F` ; la ligne exacte `irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex`.
- **Données** — `work/` lu (titres, `projects/nitrites/CLAUDE.md`, `pages/exemple`) ; écrit `work/exports/exemple.webm`.
- **Limites** — la demande de départ est un événement simulé, la vraie boîte du navigateur n'est pas vue ; le fondu est vérifié par les bords de l'onglet actif, pas par ce qu'il cache.
</details>

## `test/browser/walk.mjs`

Un parcours de tous les écrans qui note les frictions — libellés coupés, barres qui passent à la ligne, ordre de Tab — en texte à lire, sans échouer.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` sans token : Galerie, Aperçu à côté et en grand, Aide › Bibliothèques, le rail, Fichiers › Claude, une page en grand, l'éditeur du projet, `@nitr`, Réglages, un WebM ×4 d'`exemple`, un parcours de 40 Tab, `G` dans plusieurs champs, Espace sur la scène, les pages étroites.
- **Vérifie** — rien n'est comparé : comptes, textes coupés, ordre de Tab et résultats des touches sont rendus en notes. Il échoue si l'export ne finit pas en 120 s ou finit dans un autre état que `done`, si une attente expire ou si un sélecteur à cliquer manque.
- **Données** — le studio qui tourne ; écrit `work/exports/exemple.webm`.
- **Limites** — chaque friction trouvée passe quand même, il faut lire le texte ; un sélecteur d'éditeur absent ne rend rien et passe ; l'état `done` de l'export est vérifié (pas rejoué depuis : le navigateur de l'agent n'ouvre pas l'origine du studio), pas son fichier.
</details>
