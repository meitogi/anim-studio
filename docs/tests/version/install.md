> Français : [install.fr.md](install.fr.md)

# `test/version/install.test.mjs`

The two install scripts, the one line a person pastes to install or update the studio. Chapter : [README.md](README.md)

## `test/version/install.test.mjs`

Text check : `install.ps1` and `install.sh` read with their `#` lines removed, `compose.yaml`, `compose.release.yaml`, and the constants of `web/version.js`. No script is run.

### `install.ps1 : downloads files that exist in this repo, from the URLs the panel names`

An install that downloads a file the repo no longer has fails on every Windows machine at once.

<details><summary>Checks, data, limits</summary>

- **Checks** — the single-quoted raw GitHub URLs of `install.ps1` are exactly `COMPOSE_URL` and `${RAW_URL}/seccomp.json` ; each, and `INSTALL_URL`, is under `RAW_URL` and names a file present in the repo ; the script's header and `COMMANDS[0]` both read `irm ${INSTALL_URL} | iex`.
- **Data** — `install.ps1` ; `web/version.js`.
- **Limits** — a double-quoted or built URL is not collected ; the files' content is not compared.
</details>

### `install.ps1 : the folder, files and port the panel's commands expect`

The Aide's commands assume where the studio lives and on which port ; the script must put it exactly there.

<details><summary>Checks, data, limits</summary>

- **Checks** — `INSTALL_DIR` is `$HOME\anim-studio` ; the script sets `$default` to it, `$compose` to `compose.yaml` in `$dir`, writes `seccomp.json`, creates `work` and `claude`, sets `$port` to `PAGE_PORT` and `$page` to `http://127.0.0.1:$port` ; every `docker compose` command of the panel uses `-f "$HOME\anim-studio\compose.yaml"`.
- **Data** — `install.ps1` ; `INSTALL_DIR`, `PAGE_PORT`, `COMMANDS`.
- **Limits** — regex on the text : the variable names are fixed by the regex.
</details>

### `install.ps1 : Windows PowerShell 5.1 syntax, no exit (it runs inside the caller's session)`

Windows ships PowerShell 5.1 : a PowerShell 7 operator breaks the install, and `exit` would close the person's own window.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `exit` ; outside strings, no `??`, `&&`, `||`, `?.` nor ` ? ` ; at least 3 `Invoke-WebRequest`, each with `-UseBasicParsing` ; `pull` and `up -d` are each followed by `if ($LASTEXITCODE -ne 0)`.
- **Data** — `install.ps1`.
- **Limits** — a list of operators, not a parser : another 7-only feature would pass ; no PowerShell runs.
</details>

### `install.sh : downloads the same two files as install.ps1, from this repo`

The Mac and Linux install must fetch the same release compose file and seccomp profile as Windows.

<details><summary>Checks, data, limits</summary>

- **Checks** — `local raw='<RAW_URL>'` ; `"$raw/compose.release.yaml" -o "$compose"` and `"$raw/seccomp.json" -o "$dir/seccomp.json"` ; `INSTALL_SH_URL` ends in `/install.sh` ; the header holds `UNIX_COMMANDS[0]`.
- **Data** — `install.sh` ; `web/version.js`.
- **Limits** — the compose file name is literal here, not compared with `COMPOSE_URL` as for Windows.
</details>

### `install.sh : the folder, files and port the README commands expect`

The READMEs' Mac and Linux commands assume `~/anim-studio` and the page port ; the script must agree.

<details><summary>Checks, data, limits</summary>

- **Checks** — the default folder `$HOME/anim-studio`, `local compose="$dir/compose.yaml"`, `mkdir -p "$dir/work" "$dir/claude"`, `local port=<PAGE_PORT>` ; every `docker compose` line of `UNIX_COMMANDS` uses `-f ~/anim-studio/compose.yaml`.
- **Data** — `install.sh` ; `PAGE_PORT`, `UNIX_COMMANDS`.
- **Limits** — each regex fixes one line's shape.
</details>

### `install.sh : checks docker, compose and each docker step ; no exit (piped into bash)`

macOS ships bash 3.2 and the script is piped into it : a bash 4 construct or an `exit` would break the install.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `exit` ; `command -v docker`, `docker info`, `docker compose version`, `if ! docker compose -f "$compose" pull; then` and the same for `up -d` ; none of `declare -A`, `${x,,}` / `${x^^}`, `mapfile`, `readarray`, `&>>`.
- **Data** — `install.sh`.
- **Limits** — presence, not order ; five bash 4 constructs listed ; bash 3.2 is never run here.
</details>

### `install.ps1 and install.sh : at the end, where the studio lives and the command that opens it`

At the end of the install the person must see their studio's folder and the line that opens it.

<details><summary>Checks, data, limits</summary>

- **Checks** — the panel's folder command is `explorer "$HOME\anim-studio"` (Windows), `open ~/anim-studio` (Unix) ; `install.ps1` prints « Dossier du studio : $dir » and an `explorer` line with the real folder ; `install.sh` prints the folder, `open $shown` and `xdg-open $shown`, quoted when the path has spaces ; the Unix commands have the same ids, in the same order, as the Windows ones.
- **Data** — both scripts ; `web/version.js`.
- **Limits** — the printed lines are read in the source, never run.
</details>

### `install.sh : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then the question read from /dev/tty`

An update run from any folder must find the studio already installed, and never ask a question it cannot read.

<details><summary>Checks, data, limits</summary>

- **Checks** — in this order : `docker info`, `ANIM_STUDIO_DIR`, the compose project's `working_dir` label, then « Où installer le studio ? [Entrée = …] » ; the project filtered by `com.docker.compose.project=${COMPOSE_PROJECT_NAME:-anim-studio}` ; no memo file written ; the old `~/anim-studio` place as fallback ; « Mise à jour du studio dans $dir » ; the default `$PWD/anim-studio` with its root / not-writable fallback ; the answer read from `/dev/tty` only when it opens ; `~/` and other answers ; `ANIM_STUDIO_DIR='…'` written to `.env`, the old `~/.anim-studio` removed.
- **Data** — `install.sh`.
- **Limits** — order from first occurrences ; the branches are matched as text, the shell does not run them.
</details>

### `install.ps1 : Docker checked first, then ANIM_STUDIO_DIR, then the folder Docker knows, then Read-Host ; never under SystemRoot`

The same search on Windows, and never an install inside `C:\Windows` when PowerShell starts there.

<details><summary>Checks, data, limits</summary>

- **Checks** — in this order : `docker info *> $null`, `$env:ANIM_STUDIO_DIR`, the `working_dir` label, then the `Read-Host` question ; labels read with `docker inspect --format '{{json .Config.Labels}}'` ; the old `~\anim-studio` place ; « Mise à jour du studio dans $dir » ; a `StartsWith($env:SystemRoot, …)` test ; `ANIM_STUDIO_DIR='$dir'` added to `.env` ; no `Get-Content`, `Set-Content`, `Out-File`.
- **Data** — `install.ps1`.
- **Limits** — the SystemRoot rule is the presence of an expression, not a refusal seen at run time.
</details>

### `install.sh and install.ps1 : a remembered studio that is gone is said before the question ; a typed studio is updated in place`

A person who moved their studio must be told so, and typing its folder must update it, not install a second one.

<details><summary>Checks, data, limits</summary>

- **Checks** — in both scripts, « Le studio retenu ($remembered) est introuvable : déplacé ou supprimé ? » comes before « Si tu l'as déplacé, tape son nouveau chemin pour le retrouver. », before the question ; a folder holding `compose.yaml` gets « Mise à jour du studio dans $dir », else « Installation du studio dans $dir » ; `work` and `claude` are created.
- **Data** — both scripts.
- **Limits** — « in place » is the message and the folder creation ; nothing checks that `work/` survives ; any rewording fails the test.
</details>

### `install.sh and install.ps1 : a remembered studio that is gone is searched for (compose.yaml + work/.anim-studio) before the question`

A moved studio is usually in a familiar folder : the install offers it instead of starting from nothing.

<details><summary>Checks, data, limits</summary>

- **Checks** — `install.sh` searches `$PWD`, `$HOME`, Desktop, Documents, Downloads, skips `~/Library/` and `node_modules`, takes a folder with `compose.yaml` and `work/.anim-studio`, asks « Trouvé : … — c'est ton studio ? [O/n] » or « Lequel est le tien ? » ; `install.ps1` searches the same places plus OneDrive ; both search before the question ; `server/server.mjs` writes that marker (`.anim-studio/stamp.json`).
- **Data** — both scripts and `server/server.mjs`, as text.
- **Limits** — the search is never run ; its depth is not checked.
</details>

### `compose files : the project is anim-studio wherever the folder is ; work and claude are never created by Docker`

If Docker created a missing `work/` itself, a moved studio would start empty and look like lost work.

<details><summary>Checks, data, limits</summary>

- **Checks** — both compose files hold `name: anim-studio`, the long bind form for `./work` → `/work` and `./claude` → `/home/node/.claude` with `create_host_path: false`, no short `- ./work:` bind, and `ANIM_STUDIO_DIR: ${ANIM_STUDIO_DIR:-}` exactly twice.
- **Data** — `compose.yaml`, `compose.release.yaml`.
- **Limits** — the block must match its exact indentation ; the count does not say which services carry the line.
</details>
