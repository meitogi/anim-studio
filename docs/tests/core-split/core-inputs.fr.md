> English : [core-inputs.md](core-inputs.md)

# `test/core-split/core-inputs.test.mjs`

Les fichiers qui font core, et l'empreinte enregistrée pour sa version.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/core-inputs.test.mjs`

Unitaire : `coreState`, `coreInputs`, `inputsHash`, `writeRecord` de `scripts/core-inputs.mjs`, sur le
dépôt tel quel et sur des copies temporaires des fichiers dont core est construit.

### `core inputs : core/inputs.json matches the tree (else : bump core/VERSION, then node scripts/core-inputs.mjs --write)`

Une version de l'app qui change core sans nouveau numéro de core doit échouer ici, avant que
quiconque ne la publie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la version de l'état est celle de `core/VERSION` ; le `{ version, sha256 }`
  enregistré est celui de l'arbre ; les entrées comprennent `seccomp.json`,
  `template/toolkit/package.json`, `gateway/gateway.mjs`, `core/launch.mjs`, `core/VERSION`, et pas
  `core/inputs.json`.
- **Données** — l'arbre de travail tel qu'il est au lancement.
- **Limites** — cinq entrées nommées ; l'empreinte est comparée à celle enregistrée, pas à une
  valeur écrite.
</details>

### `core inputs : each kind of core change moves the hash ; an app change does not`

Chaque partie de core doit compter comme core, et un changement de la seule app ne doit pas forcer
un nouveau core.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — six modifications donnent chacune une autre empreinte : une étape core du
  Dockerfile (`procps` → `procps less`), une dépendance (`ws` 8.23.1 → 8.24.0), la boîte à outils
  (`gsap` renommé), la liste blanche de la passerelle (`example.com` ajouté), `seccomp.json`
  (`SCMP_ACT_ERRNO` → `SCMP_ACT_LOG`), le lanceur (un saut de ligne) ; la version d'app `9.9.9` dans
  `package.json` et son lock plus un commentaire après le repère app du Dockerfile gardent
  l'empreinte.
- **Données** — des copies temporaires du Dockerfile, des fichiers de paquets, de `seccomp.json`, de
  `gateway/`, de `core/`, des fichiers de paquets de la boîte à outils.
- **Limites** — une modification par sorte ; côté app, seuls la version et un commentaire changent,
  pas le code de l'app ; les copies ne sont pas supprimées après le test.
</details>

### `core inputs : a new record is refused at the same core version, written after the bump`

Enregistrer un core modifié sous son ancien numéro doit être impossible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après une modification de `core/launch.mjs`, `current` est faux et `writeRecord`
  répond `bump it first` sans rien écrire ; après `core/VERSION` = `1.0.1`, il répond
  `{ written: true }` et `current` est vrai.
- **Données** — une copie temporaire.
- **Limites** — la ligne de commande du script et la CI qui la lance ne sont pas exercées.
</details>
