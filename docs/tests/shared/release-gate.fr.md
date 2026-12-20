> English : [release-gate.md](release-gate.md)

# `test/shared/release-gate.test.mjs`

La porte de version est ce qu'une version doit passer avant son tag ; elle doit lancer la bonne porte et ne jamais prendre une mesure manquante pour un succès. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/release-gate.test.mjs`

Unitaire, dans le processus : les fonctions de `scripts/release-gate.mjs`, les deux étapes (la porte du kit de règles, le passage dans l'image) remplacées par des doublures — la vraie porte lancerait cette suite en elle-même. Les cas sans image et sans docker appellent le vrai `docker`.

### `by default the gate runs in release mode since the last tag ; --full or no tag runs it all`

Une version se juge sur ce qui a changé depuis la dernière version publiée, ou sur tout quand on le demande ou qu'il n'y en a pas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `gateArgs` donne `['--release', 'v0.1.4']` avec le tag `v0.1.4`, `['--all']` avec `--full`, et `['--all']` sans tag.
- **Données** — le tag en texte ; `git describe` n'est pas appelé ici.
- **Limites** — `lastTag()` n'est pas testé en lui-même (c'est un `git describe --tags --abbrev=0`).

</details>

### `the gate gets the arguments chosen, then the image runs, one line each and a totals line`

Qui lit la sortie doit voir le verdict de chaque étape et un total, et la porte doit recevoir les arguments choisis.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la doublure de la porte reçoit exactement `['--release', 'v0.1.4']` ; code de sortie 0 ; quatre lignes : l'en-tête qui nomme `gate.mjs --release v0.1.4 (since v0.1.4)`, `gate` puis `image` chacune `green`, et `release gate : green — 570 pass · 0 fail · 2 skip` (les comptes des deux étapes additionnés).
- **Données** — des doublures qui répondent 564 réussis / 2 ignorés et 6 réussis.
- **Limites** — le rapport JSON de la vraie porte n'est pas lu ici (`gateStep` ne tourne que depuis la commande).

</details>

### `--full hands the gate --all`

`--full` doit juger tout l'arbre et toute la suite, quoi qu'il ait changé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `full: true`, la doublure de la porte reçoit `['--all']`.
- **Données** — des doublures.
- **Limites** — rien au-delà des doublures.

</details>

### `a missing image is « could not measure », exit 2, even with the gate green`

Sans l'image de l'app, les cas du bac à sable ne tournent pas : ça doit arrêter la version, jamais la laisser passer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `imageStep` sur un tag d'image qui n'existe pas rend le code 2 et une ligne qui commence par `could not measure : no image …` (ou `no \`docker\`` là où docker manque) ; avec une porte verte, l'ensemble rend 2, sa ligne image dit `NOT MEASURED  could not measure`, la ligne des totaux `release gate : NOT MEASURED`, et une dernière ligne dit `is not a pass`.
- **Données** — le vrai `docker`, interrogé sur `anim-studio-app:no-such-tag-<pid>`.
- **Limites** — le vrai passage dans l'image (6 cas) ne tourne pas dans `npm test` : `npm run gate:release` le fait.

</details>

### `no docker program is « could not measure » too`

Une machine sans Docker ne peut pas mesurer le bac à sable, et doit le dire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `imageStep` avec un programme docker qui n'existe pas rend le code 2 et le nomme avec `ENOENT`.
- **Données** — le nom de programme `no-such-docker-<pid>`.
- **Limites** — un docker présent qui n'atteint pas son démon donne « no image », pas testé à part.

</details>

### `a refusal wins over « not measured » ; all green is the only pass`

Une étape rouge ne doit pas se cacher derrière une mesure manquante, et seul le tout vert passe.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `verdict([1, 2])` vaut 1, `verdict([0, 2])` vaut 2, `verdict([0, 0])` vaut 0.
- **Données** — les codes seuls.
- **Limites** — aucune.

</details>

### `the image run is the app service's sandbox, with a linked node_modules mounted read-only at its real path`

Les cas du bac à sable ne veulent dire quelque chose que dans les conditions du service `app` ; le `node_modules` lié d'un worktree doit se résoudre dans le conteneur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les arguments de `docker run` contiennent `--cap-drop ALL`, `--read-only`, `seccomp=<arbre>/seccomp.json`, `--network none`, `-v <arbre>:/src:ro`, et `-v /main/node_modules:/main/node_modules:ro` quand il est donné ; ils finissent par `node <image> --test test/preview/process.test.mjs` ; sans `node_modules` lié, aucun montage de ce genre.
- **Données** — des chemins inventés `/t` et `/main/node_modules`.
- **Limites** — les arguments sont comparés à `compose.yaml` en lisant, pas par un test.

</details>

### `the counts come from node:test’s summary ; a skipped case is counted`

Un cas ignoré dans l'image (pas de bubblewrap) doit se voir, sinon le passage aurait l'air vert.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `countsOf` lit `pass 5`, `fail 0`, `skipped 1` dans un résumé node:test ; un texte de plantage sans résumé donne des zéros.
- **Données** — deux textes courts.
- **Limites** — seul le rapporteur par défaut de node:test est lu.

</details>
