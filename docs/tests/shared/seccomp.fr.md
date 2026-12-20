> English : [seccomp.md](seccomp.md)

# `test/shared/seccomp.test.mjs`

Le conteneur de l'app tourne avec le filtre d'appels système de Docker lui-même, ouvert juste ce qu'il faut pour le bac à sable des commandes de Claude. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/seccomp.test.mjs`

Contrôle de texte : `seccomp.json` à la racine du dépôt, le profil par défaut de Docker figé `test/fixtures/seccomp-default-v27.5.1.json`, et `compose.yaml`.

### `seccomp : the fixture is the pinned Docker default profile`

La comparaison qui suit n'a de sens que si la base à laquelle elle compare est le vrai profil de Docker.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le sha256 de la fixture vaut `9c1025c8…cae9c76`, l'empreinte du `default.json` de moby/moby v27.5.1.
- **Données** — `test/fixtures/seccomp-default-v27.5.1.json`.
- **Limites** — que cette empreinte soit celle d'origine, on le tient du commentaire ; un profil Docker plus récent n'est pas suivi.
</details>

### `seccomp : the profile is Docker's default plus only the listed additions`

Tout appel système ouvert au-delà des deux règles relues élargirait ce que du code peut faire dans le conteneur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `seccomp.json` sans ses deux dernières règles égale la fixture, chaque clé comprise ; ces deux règles sont exactement : `clone` et `unshare` permis quand aucun espace de noms CGROUP, UTS, IPC ou NET n'est demandé (masque `0x4E000000`, `SCMP_CMP_MASKED_EQ` 0), sauf si le processus a `CAP_SYS_ADMIN`, pas sur s390 ; `mount`, `umount2`, `pivot_root` permis, sauf avec `CAP_SYS_ADMIN` ; chacune avec son commentaire `anim-studio:`.
- **Données** — `seccomp.json`, la fixture, les deux règles écrites dans le test.
- **Limites** — les ajouts doivent être les deux dernières entrées ; leurs commentaires sont comparés mot pour mot.
</details>

### `seccomp : what stays refused is not in any added rule`

Dit quelles portes restent fermées — les clés, BPF, rejoindre un autre espace de noms, la nouvelle API de montage — pour qu'aucune modification n'en ouvre une par mégarde.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — aucun de `keyctl`, `add_key`, `request_key`, `bpf`, `setns`, `clone3`, `open_tree`, `move_mount`, `fsopen` n'est dans les règles ajoutées ; le masque de `clone` laisse libres les espaces USER, PID et de montage, et retient NET.
- **Données** — les règles que `seccomp.json` ajoute au profil par défaut épinglé.
- **Limites** — neuf noms seulement ; une règle ajoutée qui autoriserait un nom hors de la liste passerait.
</details>

### `seccomp : compose.yaml gives the app the profile, never unconfined`

Un fichier de profil que personne ne charge ne protège rien ; `seccomp=unconfined` retirerait le filtre tout entier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le `security_opt` du service `app` contient `"seccomp=./seccomp.json"` et `"no-new-privileges:true"` ; le fichier ne contient aucun `seccomp=unconfined`.
- **Données** — `compose.yaml`.
- **Limites** — seule la première ligne `security_opt:` de la tranche `app` ; `compose.release.yaml` lui est lié par `test/version/compose-release.test.mjs`.
</details>
