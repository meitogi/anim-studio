> English : [launch.md](launch.md)

# `test/core-split/launch.test.mjs`

Le lanceur, la commande du conteneur de l'app : quelle app il démarre, et ce qu'il fait quand l'une
meurt.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/launch.test.mjs`

Unitaire avec de vrais processus enfants : `launch`, `listApps`, `pickApp`, `readCore` de
`core/launch.mjs`, sur un faux dossier core ; chaque fausse app est un `server.mjs` qui ajoute
« version, repli, dossier core » à un fichier `started`, puis attend ou sort avec 1.

### `listApps / pickApp : the newest valid app ; an app asking another core or another toolkit is refused ; the image is the last resort`

Après une mise à jour, le studio doit démarrer l'app la plus récente qui convient à ce core, et
jamais une qui ne convient pas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `readCore` donne `{ version: '1.0.0', toolkit }` ; un volume vide choisit l'image ;
  avec 0.2.1 dans le volume, la liste est `[0.2.1 volume, 0.2.0 image]` et 0.2.1 est choisie, 0.2.0
  quand 0.2.1 est marquée en échec ; 0.2.2 (`core ^2.0.0`) est refusée `needs core ^2.0.0`, 0.2.3
  (une autre boîte à outils) `toolkit differs from core`, 0.2.1 reste choisie ; un dossier `0.2.1`
  dont le paquet dit 0.2.7 est ignoré ; une image 0.2.5 l'emporte sur un volume 0.2.4.
- **Données** — un faux core et de fausses apps écrits dans des dossiers temporaires.
- **Limites** — la marque « en échec » est fournie par le test, pas produite par un vrai échec (le
  test suivant s'en charge).
</details>

### `` launch : runs the volume app, switches when `current` changes, falls back when the new one dies at start ``

Une mise à jour qui plante au démarrage doit remettre seule la version précédente, le studio restant
debout.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le premier démarrage écrit `0.2.1 - <root>/core` ; après que `current` désigne une
  0.2.2 qui sort aussitôt, les démarrages se lisent `0.2.1 -`, `0.2.2 -`, `0.2.1 0.2.2` (le repli
  apprend quelle version est morte) ; le journal tient un `app-exit` précoce de 0.2.2 ; le lanceur ne
  sort pas ; 0.2.1 tourne.
- **Données** — de fausses apps ; un sondage toutes les 100 ms, un délai de grâce de 3 s ; des
  attentes jusqu'à 8 s.
- **Limites** — l'arrêt de l'ancien processus lors de la bascule n'est pas vérifié ; l'app qui meurt
  meurt aussitôt, un échec lent dans le délai de grâce n'est pas essayé.
</details>

### `launch : the image app exiting ends the launcher (the container restarts)`

Quand même l'app de l'image échoue, le lanceur doit sortir pour que Docker redémarre le conteneur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une app d'image 0.2.0 qui sort avec 1 fait appeler `exit(1)` une fois au lanceur.
- **Données** — un faux core dont l'app d'image meurt au démarrage.
- **Limites** — la politique de redémarrage de Docker n'est pas testée ; le lanceur n'est pas arrêté
  si l'attente échoue.
</details>
