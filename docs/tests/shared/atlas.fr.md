> English : [atlas.md](atlas.md)

# `test/shared/atlas.test.mjs`

L'atlas est la carte des fonctionnalités de l'atelier ; sa version en un seul fichier doit montrer chaque fonctionnalité, ses pages et rien de l'app. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/atlas.test.mjs`

Écran dans jsdom et serveur dans le processus : la page en un fichier construite par `scripts/atlas.mjs` à partir de `docs/atlas/` et `docs/features/`, ouverte avec ses scripts exécutés ; puis le serveur de l'atlas sur un port libre.

### `the map : every feature of features.json once, in its zone, with its label and icon`

Une fonctionnalité absente de la carte, dans la mauvaise zone ou sans icône ferait mentir l'atlas sur l'atelier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les slugs des boutons `.feat`, triés, sont ceux de `features.json` ; chacun est dans `.zone.<sa zone>`, montre son étiquette en texte et a un `svg` avec un tracé, un cercle ou un rectangle ; les noms de zone sont ceux de `zones` dans la carte, dans l'ordre ; le compte affiche `N fonctionnalités · N pages · 0 à écrire` et aucun bouton n'est `todo`.
- **Données** — le vrai `features.json` et les vrais fichiers de l'atlas.
- **Limites** — l'icône est seulement vérifiée pour contenir une forme, pas pour être la bonne ; le mouvement réduit est forcé, l'animation du déroulé n'est donc pas jouée.

</details>

### `hover shows the short text of the page ; a click opens its three levels`

Le survol doit dire en quelques mots ce qu'est une fonctionnalité, et un clic doit ouvrir sa page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — survoler `chat` montre `<étiquette> — ` et les quatre premiers mots de sa page française, puis la sortie montre un texte qui commence par `Survole` ; ouvert à `#export`, la page est `export` avec le titre `Export`, ses deux étiquettes de niveau sont `Comment ça s'imbrique` et `Technique`, et elle a au moins 6 étapes de déroulé ; un clic sur `version` ouvre `version` titrée `Version et Aide` et marque son bouton `on`.
- **Données** — les vrais fichiers ; les premiers mots sont lus dans `docs/features/chat/README.fr.md`.
- **Limites** — seuls `chat`, `export` et `version` sont essayés ; le contenu des niveaux n'est pas jugé.

</details>

### `a feature without a page shows « à écrire » on the map and on its page`

Une fonctionnalité pas encore rédigée doit le dire, pas montrer une page vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la page française de `version` retirée des fichiers, son bouton est `todo`, le compte affiche `N fonctionnalités · N-1 pages · 1 à écrire`, le texte de sa page contient `à écrire : sa page manque`, et le survol montre `Page à écrire. The version shown`.
- **Données** — les vrais fichiers de l'atlas sans `../features/version/README.fr.md`, ouverts à `#version`.
- **Limites** — une seule page manquante ; seule la page française est retirée.

</details>

### `the server : the atlas, the docs, the parser and GSAP ; nothing else of the app`

Le serveur de l'atlas ne doit pas livrer le code de l'app ni les fichiers hors de ses dossiers.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/` répond 302 ; `/docs/atlas/` contient `<script type="module" src="atlas.js">` ; `/docs/atlas/atlas.js`, `/docs/features/features.json`, `/web/messages.js` et `/node_modules/gsap/dist/gsap.min.js` répondent 200 ; `/web/app.js`, `/server/server.mjs`, `/docs/../server/server.mjs` et `/docs/%2e%2e/package.json` répondent 404.
- **Données** — le serveur de l'atlas sur le port 0, redirections non suivies.
- **Limites** — quelques chemins, pas la liste complète de ce qui est refusé.

</details>

### `--build --out <dir> writes <dir>/index.html, the one-file page ; --build alone still writes docs/atlas/dist/atlas.html`

Un hébergeur sans GitHub Pages doit pouvoir servir l'atlas depuis un simple dossier, et le build en un fichier existant ne doit pas bouger.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le script lancé avec `--build --out <tmp>/site` y laisse exactement `index.html`, égal à la page que construit `page()`, qui contient le libellé d'une fonctionnalité, sans `src="/` ni `src="atlas.js"` restant ; lancé avec `--build` seul, `docs/atlas/dist/atlas.html` contient la même page.
- **Données** — les vrais fichiers de l'atlas, un dossier temporaire ; le vrai `docs/atlas/dist/atlas.html` est réécrit (il est ignoré par git).
- **Limites** — la page n'est pas ouverte dans un navigateur ici ; la première fonctionnalité de la carte représente tous les libellés.

</details>

### `the Pages workflow builds the same folder it publishes`

Le workflow doit lancer l'export en dossier et publier ce dossier, avec les permissions que demande Pages, sinon le déploiement n'échoue que sur GitHub.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `.github/workflows/atlas.yml` contient la ligne `node scripts/atlas.mjs --build --out _site` et l'envoi `path: _site` ; les trois actions Pages épinglées par un commit de 40 caractères avec un commentaire de version ; `pages: write` avec `id-token: write` ; un groupe `concurrency` `pages` ; le déclencheur sur `main` pour `docs/**` et `scripts/atlas.mjs`, plus `workflow_dispatch`.
- **Données** — le fichier du workflow, lu comme texte.
- **Limites** — le YAML est comparé par chaînes, pas exécuté ; seul GitHub juge le déploiement.

</details>
