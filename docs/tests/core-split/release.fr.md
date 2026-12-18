> English : [release.md](release.md)

# `test/core-split/release.test.mjs`

Comment core et l'app sont livrés : les cibles du Dockerfile, le volume app-code, le workflow CI.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/release.test.mjs`

Contrôles de texte de `Dockerfile`, `compose.yaml`, `compose.release.yaml`, `gateway/Dockerfile` et
`.github/workflows/image.yml`, et un test unitaire de `compareLayers` dans `scripts/core-layers.mjs`.

### `Dockerfile : target core runs the launcher ; the app is core by digest plus one --link layer of the app`

Une version de l'app doit réutiliser les couches de core telles quelles, pour qu'une mise à jour ne
télécharge que l'app.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les lignes `ARG CORE=core`, `FROM node:26-slim AS core`, `CMD ["node",
  "/opt/anim-studio/core/launch.mjs"]` ; la cible app est exactement `FROM ${CORE} AS app` et
  `COPY --link --from=app-files /out/ /opt/anim-studio/` ; `COPY --link --from=` pour deps, ffmpeg,
  toolkit, extras ; `touch -h -d "@$FIXED_TIME"` cinq fois ; le lockfile caché de npm retiré.
- **Données** — le Dockerfile du dépôt.
- **Limites** — du texte seulement, l'image n'est pas construite ; cinq occurrences comptées, pas ce
  que chacune touche.
</details>

### `compose : the app-code volume, read-write in the gateway, read-only in app, at the launcher's folder`

Seule la passerelle peut écrire une mise à jour ; le conteneur de l'app, où tourne Claude, doit
seulement la lire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans les deux fichiers compose, la passerelle monte `app-code:/app-code`, l'app monte
  `app-code:/opt/anim-studio/apps:ro`, et `app-code` est déclaré ; le fichier de release étiquette la
  passerelle avec `${ANIM_STUDIO_CORE_VERSION:-latest}` ; `gateway/Dockerfile` crée `/app-code`
  appartenant à `node`.
- **Données** — les fichiers compose et le Dockerfile de la passerelle du dépôt.
- **Limites** — les services sont découpés par recherche de texte, pas en lisant le YAML.
</details>

### `image.yml : core built only when its version is missing, the app on it by digest, core layers checked, archive signed`

La CI ne doit pas reconstruire core pour une version de l'app, et doit signer l'archive que propose
le panneau de mise à jour.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le workflow lance `node scripts/core-inputs.mjs`, inspecte `"$ref"`, construit
  `target: core` seulement `if: steps.published.outputs.core != 'true'`, construit `target: app` avec
  `CORE=${{ steps.core.outputs.ref }}`, lance `scripts/core-layers.mjs` dessus, lit
  `UPDATE_SIGNING_KEY`, crée une release brouillon, étiquette avec `core_version`.
- **Données** — `.github/workflows/image.yml`.
- **Limites** — du texte seulement, le workflow ne tourne jamais.
</details>

### `core-layers : core kept on every platform passes ; a moved layer, a missing platform or no app layer fails`

Le dernier contrôle de la CI doit attraper une image d'app qui a reconstruit une couche de core, ou
à laquelle manque une plateforme.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — des couches d'app par-dessus celles de core sur les deux plateformes donnent `[]` ;
  une couche changée donne `linux/amd64 : layer 2 of 2 differs (a2 → z)` ; pas d'app arm64 donne
  `linux/arm64 : no app image` ; une app égale à core donne `linux/amd64 : no app layer on top of
  core` ; rien du tout donne `core : no platform found`.
- **Données** — de courts noms de couches écrits dans le test (`a1`, `b2`…).
- **Limites** — deux plateformes ; les couches sont des noms, pas des empreintes lues dans un
  registre.
</details>
