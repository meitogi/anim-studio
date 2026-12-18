> English : [help.md](help.md)

# `test/version/help.test.mjs`

L'Aide : son onglet « Lancer / mettre à jour », « Bibliothèques » et « Liens utiles ». Chapitre : [README.fr.md](README.fr.md)

## `test/version/help.test.mjs`

`web/help.js` et `listLibraries` de `server/server.mjs` dans Node, `/api/libraries` sur le vrai serveur dans le processus du test, et l'Aide dans jsdom avec `web/index.html` et les scripts de page qu'il lui faut.

### `listLibraries : every toolkit dependency, with the installed version, licence and web page`

« Bibliothèques » dit à la personne et à Claude ce que contient vraiment la boîte à outils ; une mauvaise version ou un lien dangereux les tromperait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sept lignes, dans l'ordre, avec nom, version installée, licence et page web : `three` 0.187.0 MIT `https://threejs.org/` ; `gsap` 3.15.2 (l'installée, pas la 3.15.1 épinglée) avec son texte de licence et une page tirée de `git+https://…` ; `culori` depuis `git+ssh://…` ; `not-installed` aux champs vides ; `odd` dont la page `javascript:alert(1)` est écartée ; `scp` depuis `git@github.com:…` ; `@fontsource/inter` `OFL-1.1`.
- **Données** — un `package.json` de boîte à outils et un faux `node_modules` écrits dans un dossier temporaire.
- **Limites** — un seul schéma dangereux essayé (`javascript:`).
</details>

### `listLibraries : the engines first (Three.js, GSAP, PixiJS, lottie, d3), then the rest by name, icon sets, fonts last`

La liste se lit de haut en bas : les moteurs sur lesquels on bâtit une animation d'abord, les polices à la fin.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les noms sortent dans l'ordre `three, gsap, pixi.js, lottie-web, d3, bezier-easing, culori, vite, @tabler/icons, lucide-static, simple-icons, @fontsource/bebas-neue, @fontsource/inter`.
- **Données** — une boîte à outils de 13 dépendances, aucune installée.
- **Limites** — l'ordre seulement ; trois paquets dans le groupe « le reste par nom ».
</details>

### `/api/libraries : the list, read once, behind the Origin check`

Lire chaque paquet installé est lent, et un autre site ne doit pas lister ce que contient le studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un GET de même origine répond `[{ name: 'three', version: '0.187.0', license: 'MIT', homepage: '' }]` ; un second GET ne relit pas (1 lecture) ; un GET inter-sites depuis `https://evil.example` répond 403.
- **Données** — le serveur dans le processus, avec une doublure de `libraries` qui compte ses appels.
- **Limites** — une `libraries` qui lève une erreur n'est pas essayée ; le cas 403 envoie ensemble une origine étrangère et `cross-site`.
</details>

### `notes : the main libraries have a line and a docs link ; every note names a toolkit package ; no version kept by hand`

Les lignes en français et les liens de docs de « Bibliothèques » sont écrits à la main : ils ne doivent pas viser un paquet sorti de la boîte à outils.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 15 noms principaux (`three`, `gsap`, `pixi.js`, … `@fontsource/`, `simple-icons`) ont chacun une ligne et un lien de docs en `https://` ; chaque clé de note est une dépendance de la boîte à outils (une clé finissant par `/` par préfixe) ; `web/help.js` ne contient aucun `x.y.z` entre guillemets ; `libraryRows` donne à une police la ligne de sa famille, à `papaparse` ses docs, à un paquet inconnu une ligne vide et sa version installée.
- **Données** — les vraies `NOTES`, `template/toolkit/package.json`, trois lignes écrites dans le test.
- **Limites** — ce que disent les lignes n'est pas vérifié ; une version dans une chaîne gabarit ne serait pas vue.
</details>

### `liens utiles : the asked ones, https`

Les liens utiles ont été demandés un par un ; en perdre un, ou un lien en `http://`, passerait inaperçu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pour chacun de `polyhaven.com`, `kenney.nl`, `openverse.org`, `github.com/KhronosGroup/glTF-Sample-Assets`, la page WebCodecs de `developer.mozilla.org`, `mediabunny.dev`, `code.claude.com/docs`, un lien le contient ; chaque lien commence par `https://`.
- **Données** — `LINKS` de `web/help.js`.
- **Limites** — une recherche de sous-chaîne : un lien qui contient seulement le texte de l'hôte passe ; les libellés ne sont pas vérifiés.
</details>

### `aide : the header icon opens « Lancer / mettre à jour » ; « H » too ; Bibliothèques reads /api/libraries once`

L'Aide est l'endroit où une personne bloquée trouve la ligne qui installe, met à jour, arrête ou ouvre le studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'icône de l'en-tête ouvre la boîte sur « Lancer / mettre à jour » : la ligne `anim-studio ? · anim-studio core ?` avec « Copier », « Installer ou mettre à jour » avec la ligne PowerShell et « Copier », les cinq libellés « Ouvrir la page » … « Claude en console, si la page ne marche plus (demande le token) » ; « Coller ou changer le token » la ferme et clique une fois le badge du token ; `/api/libraries` n'est lu qu'à l'ouverture de « Bibliothèques », une fois en tout, lignes `three 0.187.0 MIT` avec sa ligne et « Docs » ; chaque lien s'ouvre dans un nouvel onglet avec `noopener` ; `#help-links-list` a un élément par lien ; la touche « h » la rouvre.
- **Données** — `web/index.html` dans jsdom ; une doublure de `fetch` qui répond deux lignes pour `/api/libraries` et ne répond jamais à `/api/info`.
- **Limites** — `/api/info` ne répond jamais : seuls les `?` d'attente s'affichent ; « Copier » est trouvé par son libellé, le presse-papiers n'est pas utilisé ; le `close` de la boîte est remplacé.
</details>

### `aide : on macOS / Linux, « Lancer / mettre à jour » shows install.sh and the terminal commands`

Une personne sur Mac ou Linux à qui l'on donne une ligne PowerShell ne pourrait ni installer ni mettre à jour.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sur `MacIntel` et `Linux x86_64` la ligne d'installation est `curl -fsSL …/install.sh | bash`, présentée pour un terminal, et les cinq autres sont celles d'`UNIX_COMMANDS` ; pas de note de ports au port par défaut ; à `http://127.0.0.1:27000/` la note Mac dit de mettre `ANIM_STUDIO_PORTS=27000-27002` devant `bash`, celle de Windows commence par « Tes ports sont décalés : dans la même fenêtre PowerShell ».
- **Données** — `navigator.platform` et l'adresse de la page réglés pour chaque cas.
- **Limites** — deux noms de plateforme Unix, un seul port décalé ; Linux à un port décalé n'est pas vérifié.
</details>

### `aide : a failed read says so and retries on the next visit ; anim:help opens a given tab`

Une « Bibliothèques » vide sans un mot ferait croire à une boîte à outils vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'événement `anim:help` avec `libraries` ouvre cet onglet ; un HTTP 500 affiche « Liste indisponible (HTTP 500) » ; partir et revenir relance la lecture (2 lectures).
- **Données** — une doublure de `fetch` qui répond 500.
- **Limites** — un `fetch` rejeté (réseau coupé) n'est pas essayé ; ce qu'affiche une nouvelle lecture réussie n'est pas lu.
</details>

### `aide : the commands name the studio's real folder when /api/info knows it, the default ones otherwise`

Un studio installé ailleurs que dans le dossier par défaut a besoin de commandes qui visent son vrai dossier.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans dossier, les lignes sont `COMMANDS` (Windows) ou `UNIX_COMMANDS` (Mac) ; avec `D:\Studio Kévin\anim-studio` les lignes du dossier, d'arrêt, des journaux et de la console le nomment, entre guillemets, celles d'installation et d'ouverture restent les mêmes ; avec `/Users/kev/Documents/anim-studio` les quatre mêmes lignes Mac le nomment sans guillemets ; avec `/home/kev/Mes animations/anim-studio` les lignes Linux du dossier et d'arrêt le mettent entre guillemets ; les parties de la boîte sont construites une fois, pas deux.
- **Données** — une doublure d'`/api/info` qui répond `{ version: '0.1.2', dir }` ; un chemin accentué, un chemin avec une espace.
- **Limites** — Linux vérifie deux lignes ; un dossier contenant `"` ou `$` n'est pas essayé ; une attente fixe de 10 ms.
</details>
