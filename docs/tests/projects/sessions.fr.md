> English : [sessions.md](sessions.md)

# `test/projects/sessions.test.mjs`

Supprimer des sessions : tous les fichiers de cette session et rien d'autre, et jamais une où Claude travaille.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/sessions.test.mjs`

Dans le processus : le vrai `server/server.mjs` en HTTP, avec `server/chat.mjs` (la requête du SDK une doublure qui retient son tour jusqu'à ce qu'on la libère), `server/projects.mjs` et `server/sessions.mjs` sur un `work/` et un dossier de Claude temporaires. Chaque session fait six entrées : transcription, `subagents`, `tool-results`, `file-history`, `session-env`, `debug`.

### `DELETE /api/sessions/<uuid> : every file of that session gone, nothing of the others ; out of project.json`

Supprimer une session libère toute sa place et ne touche à l'historique d'aucune autre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 200 `{ deleted: [S1], refused: [] }` ; plus aucune entrée de S1, les six de S2 gardées ; `history.jsonl` toujours `kept\n` ; nitrites vaut maintenant `[S2]` ; une seconde fois : 404 « Session introuvable. ».
- **Données** — S1 et S2 faites par `makeSession`, toutes deux dans le projet `nitrites`.
- **Limites** — sessions inactives seulement.
</details>

### `POST /api/sessions/delete { ids } : several at once ; unknown ones refused by name, the rest deleted`

Une suppression groupée enlève ce qu'elle peut et dit lesquelles elle n'a pas pu.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `{ ids: [S1, S3, S4] }` : 200, `deleted` `[S1, S3]`, `refused` `[{ id: S4, reason: 'Session introuvable.' }]` ; S2 entière.
- **Données** — S1, S2, S3 faites, S4 jamais.
- **Limites** — « introuvable » est la seule raison essayée ici.
</details>

### `Origin : a foreign or missing Origin is refused (403) and nothing is deleted`

Un autre site ouvert dans le navigateur ne peut pas effacer les sessions de la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `http://evil.example` et sans Origin : 403 sur les deux routes ; les six entrées de S1 restent.
- **Données** — une session.
- **Limites** — localhost sur un autre port n'est pas essayé ; le corps du 403 n'est pas lu.
</details>

### `ids : not a uuid, a path, an empty or too long list, not JSON — 400, nothing deleted`

Un identifiant fabriqué ne peut jamais atteindre un fichier hors de ceux de la session.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `nope`, `..%2F..%2Fhistory`, `<S1>.jsonl`, `<S1>%2F..` : 400 « Identifiant de session invalide. » ; ids `[]`, `['../x']`, `[S1,'x']`, `[S1, 3]`, `'all'`, `MAX_IDS + 1` : 400 ; corps `{`, `not json`, `{"ids":[`, vide envoyés en JSON : 400 `{ error: 'bad request' }` ; `GET` 405 ; S1 entière.
- **Données** — `MAX_IDS` de `server/sessions.mjs`.
- **Limites** — un corps mal formé n'est essayé que sous quatre formes (`{`, `not json`, `{"ids":[`, vide) ; aucune n'est un JSON valide du mauvais type.
</details>

### `links : a transcript or a session folder that is a link, or a link in place of a folder of Claude's home — refused, nothing followed`

Un lien symbolique posé dans le dossier de Claude ne peut pas changer une suppression en perte d'un fichier ailleurs.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — transcription liée dehors : 409 « … est un lien… », le fichier extérieur toujours `precious\n` ; `file-history/<S2>` lié : 409, l'extérieur gardé ; `session-env/` lui-même lié : 409 « session-env/ est un lien… ».
- **Données** — un dossier `outside` et `symlinkSync`.
- **Limites** — trois places de lien ; aucune sur `projects/` ou `subagents/`.
</details>

### `the session running a turn : 409 with the reason, kept ; in a batch the others go`

La session où Claude répond ne peut pas disparaître sous lui.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — pendant le tour : 409 « Claude répond dans cette session… », fichiers gardés ; un lot `[S9, S2]` supprime S2 et refuse S9 ; après le tour : 200, fichiers partis, un `reset` envoyé, l'état revenu à aucune session.
- **Données** — la doublure de requête et son `release()`.
- **Limites** — une attente fixe de 20 ms après la libération.
</details>

### `the open idle session (resumed, no token) : deleted, the chat starts a new empty session`

Supprimer la session affichée laisse la personne dans une nouvelle session propre, pas dans une vue cassée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — S1 ouverte : `{ deleted: [S1], refused: [] }` et la session de l'état `null` ; supprimer une autre session n'envoie rien au chat.
- **Données** — S1, S2, S3 ; pas de token, donc aucun tour ne tourne.
- **Limites** — que S2 reste ouverte est lu comme « rien d'envoyé ».
</details>

### `DELETE /api/projects/<nom>?sessions=1 : its sessions deleted, then the folder ; without, the sessions stay`

Supprimer un projet avec ses sessions enlève les deux ; sans la case, les sessions restent.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `nitrites?sessions=1` : 200, le dossier et S1, S2 partis ; `autre` sans : 200, les six entrées de S3 restent.
- **Données** — deux projets.
- **Limites** — la case de la page est essayée dans le test de la page.
</details>

### `a project with a written CLAUDE.md : refused before any session is deleted`

Une suppression de projet refusée laisse tout en place, sessions comprises.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `CLAUDE.md` « # Mes règles » : 409, les six entrées de S1 restent, nitrites toujours `[S1]`.
- **Données** — une session, un fichier écrit.
- **Limites** — le message du 409 n'est pas lu.
</details>

### `a project whose session runs a turn : 409, the project kept`

Un projet ne peut pas être supprimé pendant que Claude travaille dans l'une de ses sessions.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — nitrites `[S9]` pendant le tour : 409 « … Le projet est gardé… », `project.json` et les fichiers de S9 restent.
- **Données** — la doublure de requête.
- **Limites** — le message est reconnu par un fragment.
</details>

### `a page (X-Anim-Page) deletes no session — alone, in a batch, or with a project`

Une page faite par Claude, ouverte dans le studio, ne peut pas supprimer les sessions de la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — avec `x-anim-page: outil`, quatre requêtes (une, un lot, un projet avec `sessions=1` et `=0`) : 403 « Une page ne supprime pas de sessions. » ; S1 et le projet restent.
- **Données** — l'en-tête sur une requête localhost.
- **Limites** — la page n'est reconnue que par cet en-tête.
</details>
