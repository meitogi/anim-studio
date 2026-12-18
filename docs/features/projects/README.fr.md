> English : [README.md](README.md)

# Sessions et projets (`projects`)

![La colonne de gauche demande au serveur des projets de créer, déplacer, renommer ou supprimer, et il écrit work/projects/<nom>/ ; elle demande au serveur des sessions la liste et les suppressions, et il lit et efface les transcriptions de claude/projects/-work/ ; une session d'un projet lit le CLAUDE.md du projet à chaque démarrage, et ses lignes « Animation prête » sont notées dans le projet](schema.png)

La colonne de gauche liste tes sessions, les plus récentes d'abord, groupées par projet. Un
projet est un groupe de sessions avec son propre `CLAUDE.md` : Claude le lit dans chaque session
du projet. Les menus de la colonne déplacent une session d'un projet à l'autre, renomment ou
suppriment un projet.

## Comment ça s'imbrique

Le schéma n'est pas une suite : chaque flèche est une action à part.

- **Créer** — « + Nouveau projet » demande un titre ; le serveur crée le dossier
  `work/projects/<nom>/` (le titre sans accents, `-2` s'il est pris), son `project.json` et un
  `CLAUDE.md` à remplir. « Renommer… » change le titre seulement, jamais le dossier.
- **Déplacer** — le « ⋯ » d'une session, « Déplacer vers… » : une session appartient à un projet
  au plus, ou à « Sans projet ». Une session déplacée pendant que Claude y travaille redémarre
  après son tour, sinon tout de suite, pour lire le nouveau `CLAUDE.md`.
- **Démarrer** — « + » sur un projet ouvre une nouvelle session dedans ; Claude Code lit alors
  aussi `projects/<nom>/CLAUDE.md`, en plus du guide du studio et de ton propre `CLAUDE.md`.
- **Noter** — à la fin de chaque tour, les lignes « Animation prête », « Page prête » et « Plan
  prêt » de la réponse ajoutent ces noms au projet. La Galerie, Pages et Vidéos proposent alors
  « Uniquement du projet en cours ».
- **Supprimer** — « Supprimer… » sur une session efface sa transcription et ses fichiers dans le
  dossier de Claude, définitivement ; les animations, pages et plans restent. Un projet n'est
  supprimé que si son dossier ne contient rien d'autre que `project.json` et un `CLAUDE.md` non
  modifié (ou vide) ; ses sessions passent dans « Sans projet », ou sont supprimées aussi si la case est
  cochée. Une session où Claude travaille n'est jamais supprimée.
- **Sélectionner** — « Sélectionner » coche plusieurs sessions pour les supprimer d'un coup.

Une session au travail affiche « en cours » et son temps ; une qui attend une réponse « attend ta réponse ».

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La colonne | la page | groupes, menus, dialogues, sélection, le bandeau du projet au-dessus du chat, les cases « Uniquement du projet en cours » |
| Le serveur des projets | le conteneur `app` | les routes `/api/projects`, un seul projet par session, une écriture à la fois |
| Le serveur des sessions | le conteneur `app` | la liste de la colonne d'après les transcriptions, la suppression des sessions |
| Le serveur du chat | le conteneur `app` | démarre une session de projet avec son `CLAUDE.md`, note ses résultats |

### Les données

Un projet, c'est son dossier : `project.json` (titre, sessions, animations, pages, plans) et
`CLAUDE.md`. Les sessions elles-mêmes sont les transcriptions de Claude Code. Les groupes repliés
et les cases de filtre sont retenus par le navigateur. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/projects.mjs` — `createProjects()` : `list()`, `create()`, `renameTitle()`, `add()`
  (déplace une session : la retire de tous les autres projets dans la même écriture), `drop()`,
  `record()` (lit les lignes de la réponse avec `parseMessage()`), `remove()`,
  `deleteRefusal()`, `dedupe()` ; `save()` écrit un fichier temporaire puis le renomme.
- `server/sessions.mjs` — `railSessions()` (trié par dernier message, lu dans les 64 derniers Ko
  de la transcription), `lastMessageTime()`, la suppression `plan()` / `remove()` (refuse un
  lien, une transcription absente, une session au travail).
- `web/projects.js` — `drawRail()`, `sessionMenu()`, `moveSession()`, `createProject()`,
  `renameProject()`, `deleteProject()`, `deleteSelected()`, `applyFilters()`, `tagMenu()`
  (« Ajouter à » / « Retirer de » sur une carte de la Galerie). `web/projects.css` — son allure.
- Hors de la fonctionnalité : `start()` et `sessionMoved()` dans `server/chat.mjs` (le
  `CLAUDE.md` du projet par `additionalDirectories`), `newSession()` / `resumeSession()` dans
  `web/app.js`, `confirmBox()` dans `web/confirm.js`, l'éditeur ouvert par `anim:edit` dans
  `web/files.js`.

### Formats

- `project.json`, les routes HTTP et leurs refus : [DATA.md](DATA.md).
- Un nom de dossier : `^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$` ; un titre : 1 à 120 caractères.
- 500 sessions au plus par suppression.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/projects/](../../tests/projects/README.fr.md)
- `test/projects/projects.test.mjs` — création, `-2`, renommage, déplacement, un seul projet,
  étiquettes, lignes notées, suppression refusée avec son message.
- `test/projects/projects-dom.test.mjs` — la colonne, le repli, les menus, le bandeau, les
  filtres, la recherche, la sélection, les dialogues de suppression.
- `test/projects/sessions.test.mjs` — suppression de session : ses fichiers seulement, liens,
  session au travail, projet supprimé avec ses sessions, refus pour une page.
- `test/projects/chat-projects.test.mjs` — une session de projet reçoit son `CLAUDE.md`,
  reprise, un déplacement redémarre.
- `test/projects/rail.test.mjs`, `rail-order.test.mjs` — les marques, l'ordre par dernier message.
- Pas testé : l'ancien modèle de `CLAUDE.md` compté comme non modifié, un `project.json` qui
  n'est pas du JSON, « Trop de projets portent ce titre. », le vrai Claude Code qui lit le
  `CLAUDE.md` du projet.

### Invariants

- Une session appartient à un projet au plus ; si deux `project.json` la citent, le premier gagne.
- Les écritures de `project.json` passent une à une, par un fichier temporaire renommé.
- Le dossier d'un projet qui contient tes propres fichiers n'est jamais supprimé : le serveur dit ce qu'il contient.
- Une session où Claude travaille n'est jamais supprimée ; une suppression ne s'annule pas.
- Une page ne peut pas supprimer de sessions.

</details>
