> English : [chat-projects.md](chat-projects.md)

# `test/projects/chat-projects.test.mjs`

Une session lancée dans un projet tourne avec le dossier et le `CLAUDE.md` de ce projet, et y note ce qu'elle a fait.
Chapitre : [README.fr.md](README.fr.md)

## `test/projects/chat-projects.test.mjs`

Dans le processus : le chat de `server/chat.mjs` avec le vrai `server/projects.mjs` sur un `work/` temporaire, la requête du SDK remplacée par une doublure scriptée (sans HTTP). Les trois tests partagent un même chat et tournent dans l'ordre.

### `chat : a session started in a project loads its CLAUDE.md, is recorded at init, tags what it made`

Claude suit les règles propres au projet, et ce qu'il fait apparaît dans ce projet sans que la personne ait à le ranger.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — l'état nomme le projet `nitrites` ; la requête reçoit `additionalDirectories` `[<work>/projects/nitrites]`, la variable du `CLAUDE.md` de projet à `'1'`, le token `fake-token`, `settingSources` `['user', 'project', 'local']`, `cwd` le dossier de travail ; `nitrites/project.json` contient `sessions` `[SID]`, `animations` `['nitrites-titre']`, `plans` `['nitrites']` ; l'autre projet reste vide.
- **Données** — une réponse scriptée avec `Animation prête : [Titre](/animations/nitrites-titre/)` et `Plan prêt : [Plan](/videos/nitrites/PLAN.md)` ; les projets `nitrites` et `autre`.
- **Limites** — les options sont lues, Claude Code n'est jamais lancé ; pas de ligne « Page prête » ; le test attend deux messages `projects`, un nombre que fixe le code.
</details>

### `chat : resume finds the session's project and starts the same way ; a session in no project gets neither`

Rouvrir une session des jours plus tard donne toujours à Claude les règles du projet, et une session hors projet n'en reçoit aucune.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — reprendre SID tourne avec `resume` SID, le dossier nitrites, le projet `nitrites` ; reprendre une session non rangée ne reçoit ni dossier ni variable, projet `null` ; une nouvelle session hors projet de même ; une nouvelle session avec le projet `'../etc'` reçoit `null`.
- **Données** — SID rangé dans `nitrites` par le test lui-même (`projects.add`) ; un autre identifiant dans aucun `project.json`.
- **Limites** — tourne seul comme dans le fichier (ranger SID est sa première étape) ; `'../etc'` est le seul mauvais nom essayé.
</details>

### `chat : moving the open session to another project restarts claude with that project's CLAUDE.md`

Une session déplacée vers un autre projet passe aux règles de ce projet dès le message suivant, pas à un redémarrage plus tard.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — après avoir repris SID, `projects.add('autre', 'sessions', SID)` ferme la requête en cours et l'état nomme `autre` ; le message suivant lance une requête avec `resume` SID et `[<work>/projects/autre]` ; sessions de `nitrites` `[]`, de `autre` `[SID]`.
- **Données** — le même chat que les tests précédents.
- **Limites** — le déplacement est un appel direct, pas la route `PUT`.
</details>
