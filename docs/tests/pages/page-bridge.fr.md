> English : [page-bridge.md](page-bridge.md)

# `test/pages/page-bridge.test.mjs`

Les appels d'une page au studio, par `web/page-bridge.js`. Chapitre : [README.fr.md](README.fr.md)

## `test/pages/page-bridge.test.mjs`

Écran dans jsdom : le vrai `index.html` avec `copy.js`, `app.js`, `layout.js`, `pages.js`,
`messages.js`, `drafts.js` et `page-bridge.js` (onglets par `test/tabs-dom.mjs`) ; `fetch`, le WebSocket, la file
des exports et la boîte de confirmation sont des doublures qui enregistrent ce qu'elles reçoivent.

### `bridge : a call from another frame, another origin or an unmarked frame is ignored`

Seule une page ouverte dans son onglet peut parler au studio ; une animation, un autre site ou un
cadre égaré ne doit recevoir aucune réponse.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — six messages (du cadre de la page mais avec l'origine du studio ou
  `https://example.com`, du cadre de l'aperçu, d'un cadre sans la marque de page, sans source, et un
  `pages:insert` du cadre de l'aperçu) ne donnent aucune réponse, aucun appel `/api`, rien dans la
  zone de saisie.
- **Données** — `#preview-frame` de `index.html` ; un iframe ajouté sans la classe de cadre de page.
- **Limites** — un cadre marqué comme page mais pour un autre nom de page n'est pas essayé.
</details>

### `bridge : each family answered — animations, files, plans and sessions, pages and views, info`

Chaque fonction du studio qu'une page peut appeler doit répondre avec les données du studio, et être
marquée comme venant de cette page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les cinq appels de liste et `studioInfo` rendent exactement les réponses simulées, chaque appel
  `/api` porte la page `outil` ; `writeParams` → PUT `/api/animations/intro/params` `{"titre":"B"}` ;
  `exportAnimation` lit `params.json` puis met en file `{ name: 'intro', format: 'webm',
  values: { titre: 'Sauvé' }… }` ; `writeWork`, `uploadWork`, `downloadFolder` construisent les URL
  d'envoi et de zip attendues ; `openView('terminal')`, `readToken`, `__proto__`,
  `openAnimation('../CLAUDE.md')` et un export `gif` sont refusés avec leurs messages.
- **Données** — la table `ANSWERS` du test ; `addExport` et `cancelJob` remplacés par des doublures.
- **Limites** — la vraie file d'export et la vraie lecture des réglages ne tournent pas ; la
  plupart des vérifications regardent le dernier appel fait.
</details>

### `bridge : startSession opens a new session and puts the prompt in the box, unsent ; allowed while Claude answers, refused when 3 sessions run`

Une page peut vous préparer une session, mais ne doit jamais envoyer un prompt elle-même, ni lancer
une quatrième session.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `startSession('Crée la séquence 2 du plan nitrites')` → ok, la socket reçoit
  exactement `[{ type: 'new' }]`, le texte est dans la zone, `#messages` vide ; avec 2 sessions en
  cours, `openSession` et `startSession` marchent encore ; avec 3, `startSession` échoue avec
  exactement `Claude travaille déjà dans 3 sessions : réessaie quand l'une d'elles a fini.` et rien
  n'est envoyé.
- **Données** — des messages d'état avec `running: true`, passés par la réception de la page.
- **Limites** — seuls 2 et 3 sessions en cours sont essayés ; les sessions en attente non.
</details>

### `bridge : startSession from a session with an id — the prompt survives the server’s reset, that session keeps its draft`

Le « Lancer » d'une page pendant que le chat montre une session enregistrée : le prompt doit
toujours être dans la zone une fois la nouvelle session affichée, et le brouillon de l'ancienne
session ne doit pas bouger.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la session A affichée, `Brouillon de A` tapé ; `startSession('TEST-LANCER')` envoie
  exactement `[{ type: 'new' }]` ; après le `reset` et le `state` (sans id) du serveur, la zone
  contient exactement `TEST-LANCER`, `draftOf(A)` vaut toujours `Brouillon de A`, la zone a le focus
  et le curseur est à la fin.
- **Données** — un id de session fixe ; les réponses du serveur passées par la réception de la page.
- **Limites** — les messages du serveur arrivent juste après l'appel, pas 1,5 s plus tard comme sur
  une vraie pile (c'est l'ordre qui compte, et il est le même).
</details>

### `bridge : startSession from a new session — the text typed there stays, the prompt after it`

Le texte tapé dans une nouvelle session et pas envoyé n'est pas perdu quand une page en lance une
autre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — une nouvelle session affichée, `Pas encore envoyé` tapé ; après
  `startSession('TEST-LANCER')` et le `reset` et le `state` du serveur, la zone contient exactement
  `Pas encore envoyé\nTEST-LANCER`.
- **Données** — les réponses du serveur passées par la réception de la page.
- **Limites** — les lignes vides en fin du texte tapé sont retirées, ce n'est pas vérifié ici.
</details>

### `bridge : a deletion waits for the person's confirmation, naming the page and the path`

Une page ne doit jamais supprimer votre travail sans votre oui, et la question doit dire quelle page
demande et ce qui part.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `deleteWork('uploads/a.txt')` demande une fois, en nommant `uploads/a.txt` et
  `« outil »`, aucun appel avant la réponse ; « non » → réponse
  `{ ok: false, error: 'La personne a annulé.' }`, aucun appel ; `deleteAnimation('intro')` demande,
  « oui » → exactement un DELETE `/api/files?path=animations%2Fintro` de la page `outil`.
- **Données** — une doublure de confirmation dont le test tranche la promesse.
- **Limites** — une suppression acceptée n'est essayée que par `deleteAnimation`.
</details>

### `bridge : a protected write is refused before any request or confirmation`

Une page ne doit pas pouvoir changer ce que Claude a le droit de faire, même en écrivant le chemin
autrement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sept appels (`writeWork` sur `.claude/settings.json`, `.claude/./Settings.Local.JSON`,
  `notes/../.claude/agents/x.md`, `.mcp.json`, un envoi de `settings.local.json` dans `.claude`,
  `deleteWork` de `.claude` et d'un agent) échouent avec `règle ce que Claude a le droit de faire` ;
  aucun appel `/api`, aucune question posée.
- **Données** — un `Blob` de jsdom.
- **Limites** — des refus seulement ; un chemin permis voisin n'est pas essayé ici.
</details>

### `bridge : the local check agrees with the server's list and matcher`

Le refus rapide côté page et celui du serveur doivent concorder, sinon l'un laisserait passer ce que
l'autre interdit.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le `PROTECTED` du pont égale celui du serveur, dans l'ordre ; pour 11 chemins
  (`.claude`, `.CLAUDE/agents/a.md`, `''`, `.mcp.json`, `.claude/settings.json.`,
  `notes/settings.json`, `mcp.json`…) le `isProtected` du pont égale celui du serveur sur
  `/work/<chemin>`.
- **Données** — `server/page-guard.mjs` importé par le test.
- **Limites** — les chemins sont toujours comparés sous `/work/` ; les autres graphies du serveur
  sont dans `page-guard.test.mjs`.
</details>

### `bridge : pages-runtime 1's two messages still work, from a page frame only`

Les pages faites avec le premier runtime doivent continuer de marcher : insérer un texte dans la
zone, ouvrir une animation.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `pages:insert` `Bonjour` et `pages:open-animation` `intro` sont appliqués ; `..`, un
  texte de 20001 caractères et un non-texte sont ignorés ; la zone contient `Bonjour`, rien
  d'envoyé, aucune réponse.
- **Données** — des messages postés depuis le cadre de la page.
- **Limites** — la limite de longueur est essayée un caractère au-dessus.
</details>

### `bridge : projects — list, create, move a session (in, out), tag, untag, delete after the person's « Supprimer », startSession in a project`

Une page peut organiser vos projets, par les mêmes chemins que le studio, et en supprimer un vous
demande toujours.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `createProject` → POST `/api/projects` `{"title":"Shrinkflation"}` ; `moveSession`
  vers un projet → PUT, hors du projet → GET puis DELETE de la session ; `tagItem` / `untagItem` →
  PUT / DELETE ; le type `session` et le projet `../x` refusés ; `deleteProject` demande exactement
  `Supprimer le projet « nitrites » ? La page « outil » le demande.` puis DELETE ; `writeWork` sur le
  `CLAUDE.md` d'un projet avec le mtime 12.5 → PUT sur la route texte ; `startSession` dans un projet
  envoie `{ type: 'new', project: 'nitrites' }` ; `Pas Bon` refusé.
- **Données** — le projet simulé `nitrites` qui contient la session `s1` ; la confirmation répond oui.
- **Limites** — « hors du projet » n'est vérifié que par l'ordre de ses deux appels (méthode et chemin
  seulement).
</details>

### `bridge : a deleteProject the person cancels sends nothing`

Répondre « Annuler » à une page qui veut supprimer un projet doit laisser le projet.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la confirmation répondant non, `deleteProject('nitrites')` → ok faux, erreur
  exactement `La personne a annulé.`, aucun appel.
- **Données** — la doublure de confirmation.
- **Limites** — une confirmation qui lève une erreur n'est pas essayée.
</details>
