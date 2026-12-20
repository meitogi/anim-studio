> English : [gallery-and-preview.md](gallery-and-preview.md)

# Galerie et aperçu

Les cartes de la galerie, Aperçu, ses Réglages et les animations livrées, dans un vrai navigateur.
Chapitre : [README.fr.md](README.fr.md)

## `test/browser/gallery.mjs`

Le seul endroit où une animation passe de la galerie à un vrai fichier vidéo : MP4 et WebM encodés, sondés, annulés, téléchargés.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` : Galerie (chaque carte sans son format amenée à l'écran : les vignettes ne se font que pour les cartes montrées), `exemple` dans Aperçu, Rejouer, seeks à 0,3 et 1,0 s, fond et format ; « Exporter » en MP4 puis WebM ; « Exporter et télécharger » ; « Annuler » sur une tâche en cours ; un WebM de `nitrites-s01-titre`.
- **Vérifie** — chaque carte lit `format · N s · N i/s · dd/mm hh:mm`, `exemple` `16:9 · 2 s · 30 i/s` ; le chat garde au moins 300 px ; les deux seeks donnent des images différentes ; `Enregistré dans /work/exports/exemple.` ; ffprobe : H.264, 30/1, 2 s ±0,05, 60 images, sans son ; VP9 avec alpha, 60 images ; un téléchargement `exemple.webm` (lien `blob:`), une ligne lisant `exemple.webm téléchargé · …` avec son lien « Télécharger » ; l'état de la ligne annulée est `cancelled` (son libellé « Annulé » est seulement affiché) et l'horloge d'Aperçu avance pendant l'export ; le WebM de 8 s est en VP9 avec 240 images, ses images à 1, 4 et 7 s diffèrent et aucune n'est unie.
- **Données** — le studio qui tourne ; écrit et écrase `work/exports/exemple.mp4`, `exemple.webm`, `nitrites-s01-titre.webm` ; ffmpeg et ffprobe sur l'hôte.
- **Limites** — si l'export MP4 est refusé (pas d'encodeur H.264 dans le navigateur) l'étape MP4 est un SKIP, pas un échec ; le téléchargement est intercepté en remplaçant le clic du lien ; les images doivent seulement différer, pas correspondre à l'animation.
</details>

## `test/browser/gallery-scale.mjs`

Garde une galerie de 200 animations utilisable : les cartes se peignent, aucune carte vide après défilement, un seul aperçu vivant à la fois, tri et recherche.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/` avec `gen-001` … `gen-200` : 48 cartes avec le cache des vignettes froid puis chaud, un défilement jusqu'au bout écran par écran, le survol de deux cartes, un tri par nom, `cube` cherché, l'en-tête à 400.
- **Vérifie** — `/api/animations` liste au moins 200 `gen-*` ; 48 cartes, aucune carte terminée sans image décodée, au plus deux cadres d'animation dans la page ; au bout, chaque carte affichée, aucune carte en erreur ; exactement un `iframe.live` pendant le survol, aucun après ; le compte lit `N sur M` ; pas de défilement horizontal à 400.
- **Données** — des animations faites par `test/browser/gen-animations.mjs` (moitié canvas, moitié three.js), à retirer ensuite à la main avec `--remove` (la suite ne le fait pas) ; le cache de vignettes IndexedDB du navigateur, vidé avant le passage à froid.
- **Limites** — les temps de première peinture et la mémoire sont rendus, jamais comparés : une galerie lente passe ; le compte après `cube` est vérifié par sa forme, pas son nombre ; le tri n'est vérifié que sur les deux premiers noms.
</details>

## `test/browser/fix-gsap.mjs`

Fige deux corrections : l'exemple GSAP joue dans Aperçu et a sa vignette, et la ligne « au travail » du chat reste sur une ligne.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/galerie` en sombre : la carte de `nitrites-parcours-corps`, ouverte dans Aperçu ; une fausse ligne de travail (`Compose…`, 128 s, un long détail Bash) injectée dans le chat à 1440 et 400.
- **Vérifie** — la carte ne lit pas « Pas de miniature » ; `#preview-time` change en 2 s ; les morceaux de la ligne de travail sont à 2 px les uns des autres et son détail est coupé (plus large que sa boîte).
- **Données** — `nitrites-parcours-corps` dans `work/` ; sans token, sans tour de chat.
- **Limites** — c'est l'absence d'un texte de remplacement qui est vérifiée, pas une image décodée ; une horloge qui avance sur une scène vide passe ; la ligne de travail est injectée, pas reçue en flux.
</details>

## `test/browser/hover-flash.mjs`

Empêche l'aperçu au survol de clignoter : le cadre vivant reste invisible tant qu'il n'a pas dessiné, puis s'affiche.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/galerie` en sombre : survole `nitrites-parcours-corps` puis `exemple`, 60 px sous le haut de la carte, lit l'opacité du cadre vivant tout de suite et 3 s plus tard.
- **Vérifie** — opacité `0` juste après le survol, `1` après 3 s, pour les deux cartes.
- **Données** — les deux animations dans `work/` ; sans token.
- **Limites** — la première lecture est immédiate : un cadre déjà affiché échoue, un cadre absent aussi, pour la même raison apparente ; le point de survol est un décalage fixe.
</details>

## `test/browser/goto.mjs`

Garde exacts les contrôles image par image d'Aperçu : compteurs de temps et d'image, pas, Maj+pas, temps et images tapés, saisie refusée.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/animation/exemple` : `0` + Entrée dans la case du temps ; suivant trois fois, Maj+suivant, précédent ; `46` dans la case de l'image, puis `12` et Échap ; Maj+précédent ; `1,5` ; `abc` ; `i` sur la scène.
- **Vérifie** — `0.00 s / 2.00 s`, `image 1 / 60` ; `0.10 s`, `image 4` ; `1.10 s`, `image 34` ; `1.07 s`, `image 33` ; `46` donne `1.50 s` et la pause ; Échap garde 46 ; `0.50 s`, `image 16` ; `1,5` donne `1.50 s` ; `abc` est refusé et garde le focus ; `i` met le focus sur la case de l'image ; à 400 la barre tient en deux rangées au plus, rien qui dépasse.
- **Données** — `work/animations/exemple/` en lecture seule (son existence est vérifiée) ; vide les clés d'onglets et de pas enregistrés de la page avant chaque scénario.
- **Limites** — chaque valeur suppose qu'`exemple` dure 2 s à 30 i/s : un autre exemple fait échouer toute la suite ; la barre est mesurée en large mais vérifiée seulement à 400.
</details>

## `test/browser/params.mjs`

Garde les Réglages en direct : un changement redessine la scène tout de suite, « Non enregistré » s'affiche, et (avec `--set save=1`) un enregistrement survit au rechargement.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — Galerie › `exemple` dans Aperçu, Réglages ouverts ; `titre` mis à « Nitrites et jambon », `couleurBande` à `#b03a2e`, la scène tenue à 1,5 s ; la feuille à 400 px. Avec `--set save=1` : Enregistrer, recharger, puis les valeurs par défaut réenregistrées.
- **Vérifie** — Réglages à côté de la scène ; `Non enregistré` ; au moins 100 des 2304 cases de l'image ont changé ; avec l'enregistrement, `Enregistré` et les deux valeurs revenues après rechargement, puis le titre revenu à `Nitrites` ; Réglages sous la scène à 400.
- **Données** — le studio qui tourne ; avec `save=1` écrit `work/animations/exemple/params.json`, laissé sur disque avec les valeurs par défaut, sinon rien.
- **Limites** — on montre que la scène change, pas qu'elle utilise les valeurs tapées ; le `params.json` enregistré est lu au mieux, son contenu jamais vérifié ; sans `save=1` les étapes d'enregistrement sont des SKIP.
</details>

## `test/browser/showcase.mjs`

Prouve que chaque animation « Vitrine » livrée joue et se parcourt : début, milieu et fin tenus à l'arrêt.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — `/galerie` en sombre à 1440, pour chaque animation : Ouvrir, Aperçu « en grand », rejouer, puis le curseur à 10 %, 50 % et 95 % de sa durée.
- **Vérifie** — l'horloge avance en 2 s ; chaque cible du curseur atteinte à 0,05 s près, en pause ; pas de « En attente ».
- **Données** — les 13 animations de la liste de la suite dans `work/animations` ; sans token, sans chat.
- **Limites** — mouvement et curseur seulement, jamais ce qui est dessiné ; jusqu'à 45 s pour que l'horloge démarre, par animation.
</details>

## `test/browser/fresh-examples.mjs`

Vérifie ce que montre une installation neuve : le projet « Exemples » et ses sessions, chacune ouverte sur son historique, et chaque exemple dans Galerie avec sa vignette.

<details><summary>Vérifie, données, limites</summary>

- **Pilote** — une installation neuve sans token : le groupe `Exemples` du rail, chaque session listée par `/api/sessions` ouverte tour à tour, Galerie à 1440 en sombre et à 400, chaque carte sans vignette décodée amenée à l'écran (elles ne se font que pour les cartes montrées).
- **Vérifie** — 9 lignes de session (`--set sessions=`) ; chaque session ouverte devient courante, son premier message commence par son titre, une réponse existe ; exactement 14 cartes (`--set animations=`), chaque vignette décodée.
- **Données** — une pile neuve avec les exemples livrés ; lit `/api/sessions` ; les contrôles de suppression (une session, une animation, le projet) sont faits par un script shell autour de la suite, pas par elle.
- **Limites** — 9 et 14 sont des valeurs par défaut fixes : une autre vitrine échoue sur le nombre ; les comptes de messages sont affichés, pas comparés.
</details>
