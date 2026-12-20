> English : [version.md](version.md)

# `test/version/version.test.mjs`

La ligne de version, la recherche de mise à jour et les commandes que publie l'Aide. Chapitre : [README.fr.md](README.fr.md)

## `test/version/version.test.mjs`

`web/version.js` dans Node, le proxy inverse de la passerelle et le vrai `server/server.mjs` lancés dans le processus du test sur des ports libres.

### `semver : numeric per part, v prefix accepted, pre-releases ignored`

Une comparaison de texte jugerait 0.9.1 plus récent que 0.10.0 et proposerait une mise à jour à reculons, ou une préversion.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `0.10.0` > `0.9.1`, `v1.0.0` > `0.99.99`, `v0.2.0` = `0.2.0` ; `0.3.0-rc.1` et `latest` donnent `null` ; `newestTag` de `v0.9.1, v0.10.0, v0.11.0-beta, sha-abc` vaut `0.10.0`, de rien `null` ; `updateFrom` propose `0.10.0` depuis `0.9.1`, et rien pour la même, une plus ancienne ou une préversion.
- **Données** — des listes d'étiquettes écrites dans le test.
- **Limites** — pas de métadonnées de build (`+…`), pas de version en deux parties.
</details>

### `commands : the published install and update commands, word for word`

Ces lignes sont publiées pour les gens ; en changer une doit être un acte voulu, fait ici aussi.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `COMMANDS` associe, dans cet ordre, `install`, `open`, `folder`, `stop`, `logs`, `console` aux lignes exactes (`irm …/install.ps1 | iex`, `start http://127.0.0.1:24300`, `explorer "$HOME\anim-studio"`, les trois lignes `docker compose -f "$HOME\anim-studio\compose.yaml"`) ; chacune a un libellé.
- **Données** — une copie à la main des lignes publiées, dans le test.
- **Limites** — une copie à la main : les deux endroits changent ensemble ; les libellés doivent seulement exister.
</details>

### `gateway : answers its baked version (core's : the gateway is part of core) on the page origin only`

La page lit la version du core auprès de la passerelle ; l'adresse de l'aperçu ne doit pas y répondre, elle appartient à l'app.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GATEWAY_VERSION` vaut `core/VERSION` ; sur le proxy de la page, `/_gateway/version` répond `{ version: <core> }` avec `cache-control: no-store` ; sur un proxy sans état de liste (celui de l'aperçu), le chemin arrive à l'app (`app /_gateway/version`).
- **Données** — `core/VERSION` ; une petite app sur un port libre ; un état dans un dossier temporaire.
- **Limites** — « l'origine de la page » se distingue seulement par l'état donné au proxy.
</details>

### `page : CSP lets the browser reach api.github.com only ; header and panel wired`

La recherche de mise à jour appelle GitHub depuis le navigateur : la politique de la page doit permettre cet hôte et aucun autre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la CSP contient `connect-src 'self' https://api.github.com;` et `default-src 'self';` ; la page charge `/version.js`, `/version.css`, `/help.js` et a `#version`, `#version-note`, `#update-available`, `#help-launch` ; `/version.js` et `/version.css` répondent 200 ; `/api/info` répond `{ version: <package.json>, core: <core/VERSION>, fallback: null, dir: null }`.
- **Données** — le serveur dans le processus ; `package.json`, `core/VERSION`.
- **Limites** — la CSP est lue par deux expressions régulières, le HTML par sous-chaînes.
</details>

### `/api/info : dir, the folder the install script wrote to .env (ANIM_STUDIO_DIR), as given`

Les commandes de l'Aide nomment le dossier du studio ; un chemin altéré (accents, barres obliques inverses) les enverrait ailleurs.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/api/info` répond `dir` exactement `C:\Users\Kévin\Documents\anim-studio`.
- **Données** — le chemin donné directement à `createServer`.
- **Limites** — la lecture de `.env` n'est pas couverte ici : le dossier est remis au serveur par le test (l'entrée suivante couvre la variable d'environnement).
</details>

### `/api/info : with no dir handed in, dir comes from the ANIM_STUDIO_DIR environment variable`

Le dossier du script d'installation arrive au studio par l'environnement de son conteneur ; si le serveur cessait de le lire, les commandes de l'Aide ne nommeraient aucun dossier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `ANIM_STUDIO_DIR` posée et aucun `dir` donné à `createServer`, `/api/info` répond ce chemin dans `dir`.
- **Données** — `process.env.ANIM_STUDIO_DIR` posée pour le test et remise après.
- **Limites** — la variable est posée par le test ; que compose la passe au conteneur n'est pas vérifié ici.
</details>
