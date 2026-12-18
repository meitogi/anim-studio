> English : [install.md](install.md)

# `test/version/install.test.mjs`

Les deux scripts d'installation, la ligne qu'une personne colle pour installer ou mettre à jour le studio. Chapitre : [README.fr.md](README.fr.md)

## `test/version/install.test.mjs`

Contrôle de texte : `install.ps1` et `install.sh` lus sans leurs lignes `#`, `compose.yaml`, `compose.release.yaml`, et les constantes de `web/version.js`. Aucun script n'est lancé.

### `install.ps1 : downloads files that exist in this repo, from the URLs the panel names`

Une installation qui télécharge un fichier que le dépôt n'a plus échoue d'un coup sur chaque machine Windows.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les URL GitHub brutes entre apostrophes d'`install.ps1` sont exactement `COMPOSE_URL` et `${RAW_URL}/seccomp.json` ; chacune, et `INSTALL_URL`, est sous `RAW_URL` et nomme un fichier présent dans le dépôt ; l'en-tête du script et `COMMANDS[0]` lisent tous deux `irm ${INSTALL_URL} | iex`.
- **Données** — `install.ps1` ; `web/version.js`.
- **Limites** — une URL entre guillemets doubles ou construite n'est pas relevée ; le contenu des fichiers n'est pas comparé.
</details>

### `install.ps1 : the folder, files and port the panel's commands expect`

Les commandes de l'Aide supposent où vit le studio et sur quel port ; le script doit le mettre exactement là.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `INSTALL_DIR` vaut `$HOME\anim-studio` ; le script y règle `$default`, met `$compose` sur `compose.yaml` dans `$dir`, écrit `seccomp.json`, crée `work` et `claude`, règle `$port` sur `PAGE_PORT` et `$page` sur `http://127.0.0.1:$port` ; chaque commande `docker compose` du panneau utilise `-f "$HOME\anim-studio\compose.yaml"`.
- **Données** — `install.ps1` ; `INSTALL_DIR`, `PAGE_PORT`, `COMMANDS`.
- **Limites** — expressions régulières sur le texte : les noms de variables sont figés par elles.
</details>

### `install.ps1 : Windows PowerShell 5.1 syntax, no exit (it runs inside the caller's session)`

Windows livre PowerShell 5.1 : un opérateur de PowerShell 7 casse l'installation, et `exit` fermerait la fenêtre de la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas d'`exit` ; hors des chaînes, ni `??`, ni `&&`, ni `||`, ni `?.`, ni ` ? ` ; au moins 3 `Invoke-WebRequest`, chacun avec `-UseBasicParsing` ; `pull` et `up -d` sont chacun suivis de `if ($LASTEXITCODE -ne 0)`.
- **Données** — `install.ps1`.
- **Limites** — une liste d'opérateurs, pas un analyseur : une autre nouveauté de la 7 passerait ; aucun PowerShell ne tourne.
</details>

### `install.sh : downloads the same two files as install.ps1, from this repo`

L'installation Mac et Linux doit récupérer le même fichier compose de release et le même profil seccomp que Windows.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `local raw='<RAW_URL>'` ; `"$raw/compose.release.yaml" -o "$compose"` et `"$raw/seccomp.json" -o "$dir/seccomp.json"` ; `INSTALL_SH_URL` finit par `/install.sh` ; l'en-tête contient `UNIX_COMMANDS[0]`.
- **Données** — `install.sh` ; `web/version.js`.
- **Limites** — le nom du fichier compose est écrit en dur ici, pas comparé à `COMPOSE_URL` comme pour Windows.
</details>

### `install.sh : the folder, files and port the README commands expect`

Les commandes Mac et Linux des README supposent `~/anim-studio` et le port de la page ; le script doit s'y tenir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le dossier par défaut `$HOME/anim-studio`, `local compose="$dir/compose.yaml"`, `mkdir -p "$dir/work" "$dir/claude"`, `local port=<PAGE_PORT>` ; chaque ligne `docker compose` d'`UNIX_COMMANDS` utilise `-f ~/anim-studio/compose.yaml`.
- **Données** — `install.sh` ; `PAGE_PORT`, `UNIX_COMMANDS`.
- **Limites** — chaque expression fige la forme d'une ligne.
</details>

### `install.sh : checks docker, compose and each docker step ; no exit (piped into bash)`

macOS livre bash 3.2 et le script lui est passé par un tuyau : une construction de bash 4 ou un `exit` casserait l'installation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pas d'`exit` ; `command -v docker`, `docker info`, `docker compose version`, `if ! docker compose -f "$compose" pull; then` et de même pour `up -d` ; aucun de `declare -A`, `${x,,}` / `${x^^}`, `mapfile`, `readarray`, `&>>`.
- **Données** — `install.sh`.
- **Limites** — la présence, pas l'ordre ; cinq constructions de bash 4 listées ; bash 3.2 ne tourne jamais ici.
</details>

### `install.ps1 and install.sh : at the end, where the studio lives and the command that opens it`

À la fin de l'installation, la personne doit voir le dossier de son studio et la ligne qui l'ouvre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la commande « dossier » du panneau est `explorer "$HOME\anim-studio"` (Windows), `open ~/anim-studio` (Unix) ; `install.ps1` affiche « Dossier du studio : $dir » et une ligne `explorer` avec le vrai dossier ; `install.sh` affiche le dossier, `open $shown` et `xdg-open $shown`, entre guillemets quand le chemin a des espaces ; les commandes Unix ont les mêmes identifiants, dans le même ordre, que celles de Windows.
- **Données** — les deux scripts ; `web/version.js`.
- **Limites** — les lignes affichées sont lues dans le source, jamais exécutées.
</details>

### `install.sh : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then the question read from /dev/tty`

Une mise à jour lancée depuis n'importe quel dossier doit retrouver le studio déjà installé, et ne jamais poser une question qu'elle ne peut pas lire.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans cet ordre : `docker info`, `ANIM_STUDIO_DIR`, l'étiquette `working_dir` du projet compose, puis « Où installer le studio ? [Entrée = …] » ; le projet filtré par `com.docker.compose.project=${COMPOSE_PROJECT_NAME:-anim-studio}` ; aucun fichier mémo écrit ; l'ancien `~/anim-studio` en repli ; « Mise à jour du studio dans $dir » ; le défaut `$PWD/anim-studio` et son repli si racine ou non inscriptible ; la réponse lue sur `/dev/tty` seulement s'il s'ouvre ; les réponses `~/` et autres ; `ANIM_STUDIO_DIR='…'` écrit dans `.env`, l'ancien `~/.anim-studio` supprimé.
- **Données** — `install.sh`.
- **Limites** — l'ordre vient des premières occurrences ; les branches sont lues comme du texte, le shell ne les exécute pas.
</details>

### `install.ps1 : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then Read-Host ; never under SystemRoot`

La même recherche sous Windows, et jamais une installation dans `C:\Windows` quand PowerShell y démarre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans cet ordre : `docker info *> $null`, `$env:ANIM_STUDIO_DIR`, l'étiquette `working_dir`, puis la question `Read-Host` ; étiquettes lues par `docker inspect --format '{{json .Config.Labels}}'` ; l'ancien `~\anim-studio` ; « Mise à jour du studio dans $dir » ; un test `StartsWith($env:SystemRoot, …)` ; `ANIM_STUDIO_DIR='$dir'` ajouté à `.env` ; ni `Get-Content`, ni `Set-Content`, ni `Out-File`.
- **Données** — `install.ps1`.
- **Limites** — la règle SystemRoot est la présence d'une expression, pas un refus vu à l'exécution.
</details>

### `install.sh and install.ps1 : a remembered studio that is gone is said before the question ; a typed studio is updated in place`

Une personne qui a déplacé son studio doit l'apprendre, et taper son dossier doit le mettre à jour, pas en installer un second.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — dans les deux scripts, « Le studio retenu ($remembered) est introuvable : déplacé ou supprimé ? » vient avant « Si tu l'as déplacé, tape son nouveau chemin pour le retrouver. », avant la question ; un dossier qui contient `compose.yaml` reçoit « Mise à jour du studio dans $dir », sinon « Installation du studio dans $dir » ; `work` et `claude` sont créés.
- **Données** — les deux scripts.
- **Limites** — « sur place » se réduit au message et à la création des dossiers ; rien ne vérifie que `work/` survit ; toute reformulation fait échouer le test.
</details>

### `install.sh and install.ps1 : a remembered studio that is gone is searched for (compose.yaml + work/.anim-studio) before the question`

Un studio déplacé est le plus souvent dans un dossier familier : l'installation le propose au lieu de repartir de rien.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `install.sh` cherche dans `$PWD`, `$HOME`, Bureau, Documents, Téléchargements, saute `~/Library/` et `node_modules`, retient un dossier avec `compose.yaml` et `work/.anim-studio`, demande « Trouvé : … — c'est ton studio ? [O/n] » ou « Lequel est le tien ? » ; `install.ps1` cherche aux mêmes endroits plus OneDrive ; les deux cherchent avant la question ; `server/server.mjs` écrit ce repère (`.anim-studio/stamp.json`).
- **Données** — les deux scripts et `server/server.mjs`, comme du texte.
- **Limites** — la recherche n'est jamais exécutée ; sa profondeur n'est pas vérifiée.
</details>

### `compose files : the project is anim-studio wherever the folder is ; work and claude are never created by Docker`

Si Docker créait lui-même un `work/` manquant, un studio déplacé démarrerait vide et ferait croire à un travail perdu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les deux fichiers compose contiennent `name: anim-studio`, la forme longue du montage pour `./work` → `/work` et `./claude` → `/home/node/.claude` avec `create_host_path: false`, aucun montage court `- ./work:`, et `ANIM_STUDIO_DIR: ${ANIM_STUDIO_DIR:-}` exactement deux fois.
- **Données** — `compose.yaml`, `compose.release.yaml`.
- **Limites** — le bloc doit avoir son indentation exacte ; le compte ne dit pas quels services portent la ligne.
</details>
