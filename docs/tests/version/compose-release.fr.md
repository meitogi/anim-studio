> English : [compose-release.md](compose-release.md)

# `test/version/compose-release.test.mjs`

Le fichier compose de release que les gens installent doit rester celui du dev, en téléchargeant les images au lieu de les construire. Chapitre : [README.fr.md](README.fr.md)

## `test/version/compose-release.test.mjs`

Contrôle de texte : `compose.release.yaml`, `compose.yaml` et `.github/workflows/image.yml` lus comme du texte.

### `compose.release.yaml : the dev compose.yaml line for line, images instead of builds`

Un réglage de sécurité ajouté à la pile de dev mais oublié dans la release partirait chez chaque utilisateur sans lui.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les deux fichiers réduits à leurs lignes utiles (commentaires et lignes vides retirés ; chaque `image:` de la release et chaque `build:` du dev retirés avec ce qui est imbriqué dessous) sont égaux, ligne à ligne.
- **Données** — les deux fichiers compose à la racine du dépôt.
- **Limites** — ce qui est sous `build:` ou `image:` n'est jamais comparé ; un `#` dans une valeur est coupé comme un commentaire.
</details>

### `compose.release.yaml : pulls the published images, builds nothing`

Une installation doit télécharger les images publiées, jamais tenter de construire depuis des sources que l'utilisateur n'a pas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas de `build:`, pas d'`additional_contexts` ; les images sont, dans l'ordre, `ghcr.io/meitogi/anim-studio-gateway:${ANIM_STUDIO_CORE_VERSION:-latest}` et `ghcr.io/meitogi/anim-studio:${ANIM_STUDIO_VERSION:-latest}` ; le workflow de publication nomme `anim-studio`, `anim-studio-gateway` et `build-contexts: repo=.`.
- **Données** — `compose.release.yaml`, `.github/workflows/image.yml`.
- **Limites** — le workflow est lu par expressions régulières sur le texte brut, pas analysé : les mêmes mots dans un commentaire passeraient.
</details>

### `the drift check sees a drift`

Prouve que la comparaison ligne à ligne ci-dessus peut échouer, donc que son vert veut dire quelque chose.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans `"seccomp=./seccomp.json", ` dans le texte de la release, les deux fichiers réduits ne sont plus égaux.
- **Données** — une copie en mémoire de `compose.release.yaml`, modifiée une fois.
- **Limites** — une seule sorte d'écart, sur une ligne.
</details>
