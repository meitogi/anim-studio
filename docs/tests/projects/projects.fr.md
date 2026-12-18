> English : [projects.md](projects.md)

# `test/projects/projects.test.mjs`

Les projets sur disque : les fichiers écrits, les déplacements, les étiquettes, le refus de suppression, ce qu'un tour note.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/projects.test.mjs`

Dans le processus : le vrai `server/server.mjs` sur un port libre, piloté en HTTP, avec `server/projects.mjs` sur un `work/` temporaire ; `slugify` seul, dans Node.

### `slugify : lower case, accents dropped, dashes, 60 characters, « projet » when empty`

N'importe quel titre tapé par la personne donne un nom de dossier sûr et lisible.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — « Nitrites (YouTube) » → `nitrites-youtube` ; « Ultra-transformés : épisode 2 » → `ultra-transformes-episode-2` ; `???` → `projet` ; 80 lettres → 60 ; 59 lettres + « b » → les 59 lettres.
- **Données** — chaînes en ligne.
- **Limites** — aucune écriture non latine.
</details>

### `projects : create writes project.json and the CLAUDE.md template ; a taken name gets -2`

Un nouveau projet arrive complet sur le disque, et n'écrase jamais un autre du même nom.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `POST /api/projects` « Nitrites (YouTube) » : 201, `nom` `nitrites-youtube`, `project.json` `{ title, sessions: [], animations: [], pages: [], plans: [] }`, `CLAUDE.md` le modèle ; un second reçoit `nitrites-youtube-2` ; le dossier contient exactement ces deux fichiers ; un titre vide 400 ; sans Origin ou une Origin étrangère 403.
- **Données** — un `work/` temporaire ; requêtes depuis `http://localhost:<port>`.
- **Limites** — aucune écriture qui échoue n'est essayée.
</details>

### `projects : rename changes the title only ; a bad name is refused`

Renommer un projet ne déplace jamais son dossier : rien de ce qui pointe dessus ne casse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `PATCH` donne 200 et le nouveau titre, le dossier toujours là ; un projet inconnu 404 ; `..%2Fx` et `Maj` 400.
- **Données** — un projet « Shrinkflation ».
- **Limites** — que le nom du dossier n'a pas changé est lu comme « il existe toujours ».
</details>

### `projects : a session moved into a project leaves its former one ; DELETE puts it back « Sans projet »`

Une session appartient à un projet au plus : elle n'apparaît jamais deux fois dans le rail.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — PUT dans alpha : `[S1]`, une seconde fois sans doublon ; dans beta : alpha `[]`, beta `[S1]`, `projectOf` `beta` ; DELETE : `null` ; le crochet de déplacement a vu `[[S1,'alpha'], [S1,'beta'], [S1,null]]` ; un mauvais identifiant ou chemin 400.
- **Données** — un identifiant de session.
- **Limites** — les cas 400 ne vérifient pas que les fichiers sont intacts.
</details>

### `projects : a session in two project.json belongs to the first by name ; the next write fixes the other file`

Un `project.json` modifié à la main jusqu'à la contradiction est lu de façon cohérente et réparé à l'écriture suivante.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `zz-a` `[S2]` et `zz-b` `[S2, S1]` se lisent zz-a `[S2]`, zz-b `[S1]` ; après avoir renommé zz-a, le fichier de zz-b contient `[S1]`.
- **Données** — deux `project.json` écrits à la main.
- **Limites** — « le premier par son nom » est l'ordre de dossiers que lit le code.
</details>

### `projects : tags — animations, pages and plans, no duplicate, an item in several projects`

Une animation, une page ou un plan peut être rangé dans plusieurs projets sans être copié.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `tags/project.json` vaut `{ title: 'Tags', sessions: [], animations: ['nitrites-titre'], pages: ['outil'], plans: ['nitrites'] }` ; la même animation dans `tags-2` ; la retirer de l'un laisse l'autre ; `animations/..` 400.
- **Données** — noms en ligne.
- **Limites** — le retrait et le mauvais nom ne sont essayés que sur les animations.
</details>

### `projects : a turn's « Animation prête » / « Page prête » / « Plan prêt » lines are recorded in the project`

Ce que Claude annonce comme prêt est rangé dans le projet, et un exemple dans un bloc de code ne l'est pas.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `resultsIn` donne `{ animations: ['nitrites-titre'], pages: ['outil'], plans: ['nitrites'] }`, la ligne du bloc de code ignorée, `**Page prête**` lu ; deux tours ajoutent `b` après `nitrites-titre` ; un projet inconnu ne reçoit pas de dossier.
- **Données** — une réponse avec les trois lignes et une « Animation prête » dans un bloc de code.
- **Limites** — la forme en gras n'est essayée que pour « Page ».
</details>

### `projects : delete refused (409, in French, saying what is inside) unless only project.json + an unwritten CLAUDE.md`

Supprimer un projet n'efface jamais les règles ou les fichiers de la personne : il dit ce qu'il contient et demande de le vider.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec un `CLAUDE.md` écrit et `sources/` : 409, « Le dossier projects/gamma/ contient un CLAUDE.md écrit, le dossier sources/. Vide-le d'abord (dans Fichiers, ou demande à Claude), ou garde le projet : rien n'est effacé sans toi. », le fichier gardé ; vidé : 200, le dossier parti, sa session revenue hors projet ; un projet neuf 200 ; une seconde fois 404.
- **Données** — le projet `gamma` avec une session.
- **Limites** — « non écrit » est essayé avec le modèle et un fichier blanc ; `sources/` est la seule entrée en plus.
</details>
