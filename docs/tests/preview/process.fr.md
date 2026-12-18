> English : [process.md](process.md)

# `test/preview/process.test.mjs`

Aperçu — une page du chapitre.

Chapitre : [README.fr.md](README.fr.md)

## `test/preview/process.test.mjs`

Serveur dans le processus et processus fils : le vrai processus d'aperçu (`startPreviewProcess` de `server/preview.mjs`) sur un `work/` temporaire dont `node_modules/sass` est un piège qui dit où il s'est exécuté et ce qu'il a pu voir ; un faux token est posé par le vrai `POST /api/token`, et un `claude` de substitution le porte dans son env.

### `what /work makes Vite load runs in the preview’s process, which is given no token`

Vite charge ce que Claude écrit dans `/work` ; ce code doit tourner dans un processus qui n'a pas de token et auquel on ne peut rien envoyer.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le piège s'est exécuté dans le processus de l'aperçu, pas celui du test ; son env ne contient que des clés de `PASS_ENV`, et ni son env, ni ses arguments, ni `/proc` vu de l'extérieur ne contiennent le token ni une variable `CLAUDE` ; pas de `process.send`, pas de canal IPC, et lire le tuyau qu'on lui donne finit aussitôt sans rien ; les noms de pack qu'il renvoie, `dice` et `not-installed`, sont ceux passés à `onPackUse`, et seul `dice` est marqué dans le magasin ; les lignes `listening` falsifiées sont écartées (un seul démarrage) ; sa fausse ligne de journal au format du serveur revient sous la forme `says: …` et jamais nue ; après un `SIGKILL` l'aperçu redémarre avec un autre pid, journalise `stopped (SIGKILL) ; starting again in 0 ms` et répond 200 pour `main.js` ; après `stop()` son processus a disparu.
- **Données** — un `work/` temporaire avec le piège, `animations/a/s.css` qui importe un `.scss`, `main.js` qui importe du pack `dice` ; un faux token ; un processus `claude` de substitution ; lancé avec `sandbox: false`.
- **Limites** — pas de bac à sable ici : le test affirme qu'un processus du même utilisateur peut lire le token dans l'env de `claude`, d'où l'usage obligatoire de bubblewrap par le serveur ; il échoue sur une machine qui cache `/proc` au même utilisateur.

</details>

### `under bubblewrap, the preview’s process can name no other process and write only /work/pages`

Avec bubblewrap, le code venu de `/work` ne doit voir aucun autre processus, aucun token et aucun dossier qu'il peut écrire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le token n'est nulle part dans le relevé du piège ; chaque processus qu'il liste est un `bwrap` ou `preview-child.mjs` et il se liste lui-même ; les pids du serveur et de `claude` ne désignent rien (ou un de ses propres fils d'exécution) ; il peut écrire `work/pages` mais pas `work`, `work/.claude`, le magasin de packs ni le dossier personnel, et `/tmp` seulement quand les dossiers du test sont sous `/tmp/` ; le dossier personnel qu'il voit est vide ; le token n'est ni dans l'env ni dans la ligne de commande vus de l'extérieur ; les noms de pack renvoyés sont `dice` et `not-installed`.
- **Données** — le même `work/` et le même piège, lancé avec `sandbox: true`.
- **Limites** — ignoré là où bubblewrap n'est pas installé (le devcontainer) : il ne tourne que dans l'image de l'app ; délai 60 s.

</details>

### `a pages folder that is a link is not followed : nothing behind it becomes writable`

Claude pourrait faire de `work/pages` un lien ; le dossier derrière ne doit pas devenir inscriptible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la requête du piège reçoit toujours 200 ; le dossier derrière le lien reste vide (`[]`) ; le journal contient `pages is not a folder ; pages cannot write their files`.
- **Données** — `work/pages` remplacé par un lien vers un dossier `behind` à côté de `work/`, puis le démarrage sous bac à sable.
- **Limites** — ignoré là où bubblewrap n'est pas installé (le devcontainer) ; un seul genre de lien, le lien symbolique.

</details>

### `without bubblewrap there is no preview, never an unsandboxed one`

Une machine sans bubblewrap doit n'avoir aucun aperçu plutôt qu'un aperçu qui exécute le code de `/work` sans protection.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le premier démarrage raté est compté 0 ; la seule ligne de journal est `bwrap did not start (ENOENT) ; starting again in 1073741824 ms` ; `ready` ne se résout pas ; `stop()` rend la main.
- **Données** — un `work/` et un env dont `PATH` est un dossier qui n'existe pas ; `retry` rend un très long délai.
- **Limites** — tourne partout, sans besoin de bubblewrap ; seulement le cas d'un programme absent, pas celui d'un programme qui démarre et échoue.

</details>

### `the sandbox : own user and PID namespaces, a fresh /proc, read-only but the pages, Claude’s home hidden`

Les arguments donnés à bubblewrap gardent l'aperçu dans sa boîte ; un argument manquant l'ouvrirait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les arguments contiennent `--unshare-user`, `--unshare-pid`, `--disable-userns`, `--die-with-parent`, `--proc /proc` ; `--ro-bind / /` vient avant `--tmpfs /tmp` et la ligne finit par `--bind-fd 4 /work/pages` ; `/tmp` et `/dev/shm` ont chacun un `--size` devant eux ; le dossier personnel est lié en lecture seule puis caché par un `--tmpfs` remonté en lecture seule, et un dossier absent n'est pas nommé ; hors le descripteur des pages il n'y a aucun `--bind`, `--bind-fd` ni `--bind-try`, et aucun du tout sans descripteur.
- **Données** — `sandboxArgs` appelé avec un dossier personnel temporaire, un dossier absent et `pages: 4`, puis avec `work` seul.
- **Limites** — la liste d'arguments seulement : bubblewrap n'est pas lancé, l'effet relève des deux tests sous bac à sable ci-dessus.

</details>

### `the server never runs the preview in its own process`

Si le serveur lançait Vite lui-même, le code de `/work` tournerait à côté du token.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `server/server.mjs` contient `startPreviewProcess({` ; il n'a pas d'option `sandbox :` ; il ne nomme ni `startPreview` seul, ni `from 'vite'`, ni `import('vite')`.
- **Données** — le texte de `server/server.mjs`.
- **Limites** — un contrôle de texte : une autre façon de charger Vite, ou un import renommé, ne serait pas vue.

</details>
