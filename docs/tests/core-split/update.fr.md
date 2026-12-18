> English : [update.md](update.md)

# `test/core-split/update.test.mjs`

Le chemin de mise à jour de la passerelle : une version signée installée dans le volume app-code,
tout le reste refusé sans rien écrire.
Chapitre : [README.fr.md](README.fr.md)

## `test/core-split/update.test.mjs`

Unitaire : `createUpdater` de `gateway/update.mjs` avec un fetch qui sert des fichiers par nom, des
versions construites par `buildRelease` à partir des `server/`, `web/`, `runtime/`, `template/` du
dépôt et signées avec une clé Ed25519 créée à chaque lancement — jamais la vraie ; le dernier test
lance le reverse proxy de la passerelle sur un port local.

### `` update : a signed release is written as <version>/ and `current` points at it — same bytes as the repo ``

Une bonne mise à jour doit arriver entière, avec exactement les fichiers publiés, et être celle que
le lanceur démarre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `status()` dit activé, compatible, rien d'installé, offre `0.2.1` avec les notes `- Ce
  qui change.` et la taille de l'archive ; `install()` donne `{ version: '0.2.1' }` ; `current`
  contient `0.2.1\n` ; `server/server.mjs`, `web/index.html`, `template/toolkit/package.json` sont
  identiques octet pour octet à ceux du dépôt ; le paquet dit 0.2.1 ; aucun dossier temporaire ne
  reste.
- **Données** — les fichiers du dépôt ; une paire de clés créée par le test.
- **Limites** — trois fichiers comparés octet pour octet.
</details>

### `update : keeps the previous version for the fallback, removes older ones, refuses the same version again`

Le volume doit garder la version de repli, ne pas se remplir, et ne jamais installer la même version
ni une plus ancienne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après 0.2.1, 0.2.2, 0.2.3 le dossier contient `0.2.2`, `0.2.3`, `current` ; 0.2.3 de
  nouveau et 0.2.0 sont refusées `not-newer` ; 0.2.3 reste installée.
- **Données** — trois versions construites à partir du dépôt.
- **Limites** — le code est vérifié, pas le message.
</details>

### `update : a manifest signed by another key is refused, nothing written`

Seule une version signée par la clé du studio peut changer le code que le studio fait tourner.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une autre clé, un manifeste modifié après signature (`"size": ` → `"size": 1`) et une
  signature `not base64 at all` sont chacun refusés `signature`, le volume vide ; avec une mauvaise
  signature, `status()` dit `error: 'signature'` et ne propose rien.
- **Données** — une seconde paire de clés ; le manifeste modifié comme texte.
- **Limites** — la falsification suppose le texte `"size": ` dans le manifeste.
</details>

### `update : an archive other than the signed one is refused (sha256), nothing written`

Une archive échangée en route doit être refusée, même quand le manifeste est authentique.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un bit inversé à 20 octets de la fin est refusé `sha256` ; un octet de plus est
  refusé `size` ; le volume reste vide.
- **Données** — l'archive signée, abîmée par le test.
- **Limites** — une seule position pour le bit inversé.
</details>

### `update : an app asking another core is refused before downloading it, nothing written`

Une mise à jour que ce moteur ne peut pas faire tourner doit être refusée avant tout téléchargement
lourd.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec core `^2.0.0`, `compatible` est faux ; `install()` est refusé `core` ; le nom de
  l'archive n'est pas parmi les fichiers demandés ; le volume est vide.
- **Données** — un fetch qui note chaque URL.
- **Limites** — quels petits fichiers ont été demandés n'est pas vérifié.
</details>

### `update : a truncated archive is refused even when its size and sha256 are the signed ones, nothing written`

Même une version signée pour une archive coupée ne doit pas laisser une moitié d'app dans le volume.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un manifeste signé pour la première moitié de l'archive est refusé `archive` et le
  volume est vide.
- **Données** — l'archive coupée en deux, son manifeste signé avec la clé du test.
- **Limites** — une seule coupe, au milieu.
</details>

### `update : a signed archive with a path outside the app, or not the signed version, is refused`

Même signée, une archive ne doit pas écrire hors des dossiers de l'app, ni apporter une autre
version que celle annoncée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — quatre archives signées sont chacune refusées `content`, le volume vide : un chemin
  `web/../../etc/x`, un chemin `core/launch.mjs`, un paquet qui dit 0.2.9 sous un manifeste 0.2.1,
  une archive sans `server/server.mjs`.
- **Données** — de petites archives emballées par le test.
- **Limites** — les quatre partagent un même code : quelle règle a refusé chacune n'est pas
  distingué.
</details>

### `update : no key baked in core → the button is off, nothing fetched`

Sans clé de publication dans core, le studio ne doit ni proposer ni chercher de mise à jour.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans clé publique, `status()` vaut `{ enabled: false, core: '1.0.0', installed: null }`,
  `install()` est refusé `disabled`, rien n'est demandé.
- **Données** — un fetch qui compte.
- **Limites** — rien au-delà de ces trois valeurs.
</details>

### `gateway : /_gateway/update on the page origin only ; a POST from another origin is refused, nothing written`

Un autre site ouvert dans le navigateur ne doit pas pouvoir déclencher une mise à jour.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — à travers le vrai reverse proxy : un POST avec `Origin: http://evil.example` et un
  sans Origin reçoivent 403, le volume reste vide ; un GET de même origine montre l'offre 0.2.1 ; un
  POST depuis l'origine de la page installe `{ version: '0.2.1' }` ; un second reçoit 422
  `{ error: 'not-newer' }`.
- **Données** — un serveur d'app local qui répond `app`, un état de passerelle dans un dossier
  temporaire, une version signée.
- **Limites** — un GET depuis une autre origine n'est pas essayé ; le serveur d'app n'est fermé que
  si le test passe.
</details>
