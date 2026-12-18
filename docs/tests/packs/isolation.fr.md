> English : [isolation.md](isolation.md)

# `test/packs/isolation.test.mjs`

La réserve des packs est accessible en écriture à Claude : elle doit rester hors de tous les chemins
de modules des processus qui tiennent le token ou démarrent le serveur.
Chapitre : [README.fr.md](README.fr.md)

## `test/packs/isolation.test.mjs`

Contrôles de texte des fichiers compose et du Dockerfile, la recherche de modules de Node pour les
dossiers de l'image, et un processus Node enfant qui importe les vrais `server/gallery.mjs` et
`server/server.mjs`.

### `compose : the packs volume is mounted read-write in the app at /packs, never in the gateway`

Claude installe les packs dans `/packs` ; la passerelle, qui écrit les mises à jour, ne doit jamais
voir ce volume.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans les deux fichiers compose, l'app monte `- packs:/packs`, la passerelle n'a pas
  de `packs`, le volume est déclaré ; `STORE` vaut `/packs` ; le Dockerfile crée `/out/packs`
  appartenant à `1000:1000` ; pas de `NODE_PATH` dans le Dockerfile.
- **Données** — les fichiers compose et le Dockerfile du dépôt.
- **Limites** — du texte et des motifs, pas de lecture du YAML, pas d'image construite.
</details>

### `module paths : the store is on none of the server’s, the launcher’s or an updated app’s`

Du code que Claude dépose dans la réserve ne doit jamais être pris par un import du serveur ou du
lanceur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour le serveur, core, runtime, le serveur d'une app mise à jour et un dossier
  d'animation, chaque entrée de `Module._nodeModulePaths` reste hors de `/packs` ; `/packs/` n'est
  sous aucun de `/opt/anim-studio/`, `/node_modules/`, `/work/`.
- **Données** — les noms de dossiers de l'image, écrits dans le test.
- **Limites** — la liste de recherche de Node pour ces noms, pas une résolution dans la vraie image.
</details>

### `the server’s import of vite and ws never comes from the store, even one that holds them`

Même une réserve qui tient des paquets aux noms de ceux du serveur ne doit faire tourner aucun code
dans le serveur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un processus enfant dans `server/` avec `ANIM_PACKS_DIR` importe le serveur, démarre
  et ferme l'aperçu : le fichier témoin du piège n'est jamais écrit, et `vite` et `ws` se résolvent
  hors de la réserve.
- **Données** — un pack `trap` dont `vite` et `ws` écrivent un fichier témoin quand ils sont chargés.
- **Limites** — l'aperçu démarré ne reçoit aucune requête ; d'autres noms de paquets que ces deux-là
  ne sont pas essayés.
</details>
