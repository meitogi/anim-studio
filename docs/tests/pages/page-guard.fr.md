> English : [page-guard.md](page-guard.md)

# `test/pages/page-guard.test.mjs`

Ce que le serveur du studio refuse à l'appel d'une page. Chapitre : [README.fr.md](README.fr.md)

## `test/pages/page-guard.test.mjs`

Unitaire et serveur dans le processus : les fonctions pures de `server/page-guard.mjs`, puis le vrai
`server/server.mjs` avec `server/files.mjs` sur un `work/` temporaire, l'appel d'une page étant une
requête qui porte `x-anim-page: outil`.

### `page-guard : every path the Dockerfile's managed settings deny is protected for pages ; memory/ stays open to Claude`

Ce que Claude Code n'a pas le droit de modifier doit aussi être interdit à une page, sinon une page
serait un moyen de contourner les règles de Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les réglages gérés du `Dockerfile` sont trouvés ; chaque interdiction est
  `Edit(//chemin)` ; chaque chemin (un motif changé en un nom concret) est `isProtected` ; aucun
  n'est sous `/home/node/.claude/memory` ni un `/home/node/.claude/**` global ; `CLAUDE.md`, `settings.json`, `.claude.json`,
  `skills/**`, `projects/**` du dossier de Claude en font partie ; `PROTECTED` n'est pas plus long
  que les interdictions. La liste plus étroite `RUNS_CODE` (ce que le studio refuse à tout le
  monde) : chaque entrée est aussi interdite par l'image, sauf sept que le studio ajoute lui-même
  (dans `/work/.claude/` : `commands`, `hooks`, `plugins`, `rules`, `output-styles`, `workflows`, et
  `/work/.git`), qui doivent toutes figurer dans la liste ; chacune des autres, rendue concrète, est
  `isProtected`. `runsCode` est faux pour le `CLAUDE.md` de `/work/.claude` et celui du dossier de
  Claude, le `memory/a.md` de Claude, le `SKILL.md` d'un skill et un `params.json`, et vrai pour
  `/work/.claude/settings.json`, `/work/.mcp.json` et le `settings.local.json` de Claude.
- **Données** — le `Dockerfile` du dépôt, lu pendant le test ; la liste des sept chemins propres au
  studio, écrite dans le test.
- **Limites** — le motif est rendu concret grossièrement (premier `/**`, premier `*`) ; seul le sens
  interdiction → protégé est vérifié, pas l'inverse ; les sept chemins propres au studio ne sont
  pas comparés à l'image ni passés dans `isProtected`.
</details>

### `page-guard : a page reads Claude's home, never writes it`

Une page ne doit pas pouvoir changer la mémoire de Claude ni votre `CLAUDE.md` personnel.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis une page, PUT sur la route texte, DELETE et envoi dans le `memory/` de Claude
  donnent chacun 403 avec un message qui contient `dossier de Claude`.
- **Données** — l'en-tête de page.
- **Limites** — ce serveur est construit sans dossier de Claude : le refus pourrait venir du dossier
  absent autant que de la garde, seul le message les distingue.
</details>

### `page-guard : the matcher — the files, their folders, case and Windows spellings ; nothing beside them`

La règle doit attraper toutes les graphies d'un fichier protégé, et rien de ce qui lui ressemble
seulement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — protégés : `/work/.claude/settings.json`, `settings.local.json`, `agents/x.md`,
  `agents`, `/work/.mcp.json`, le `.credentials.json` de Claude, `/work/.claude`, `/work`, `/`,
  `.CLAUDE/Settings.JSON`, un point final, une espace finale, `:$DATA`, `.Mcp.Json` ; non protégés :
  le `SKILL.md` d'un skill, `.claude/settings`, `notes/settings.json`, un `params.json`, `mcp.json`,
  `/home/node/other`.
- **Données** — des chaînes de chemins.
- **Limites** — la règle seule : ni système de fichiers ni lien (les tests suivants s'en chargent).
</details>

### `page-guard : a write of the settings is refused to a page, and to the person too`

Personne ne doit pouvoir réécrire les réglages de Claude par le studio : ce que `claude` exécute ne
doit pas venir d'une requête que tout ce qui tourne sur le conteneur peut forger, la vôtre comme
celle d'une page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis une page, un envoi par-dessus `.claude/settings.json` → 403,
  `règle ce que Claude a le droit de faire`, fichier toujours `{}` ; la même requête sans l'en-tête
  de page → 403 aussi, erreur `protected`, fichier toujours `{}` ; un envoi de `.claude/CLAUDE.md`
  sans l'en-tête de page → 201.
- **Données** — `work/.claude/settings.json` qui contient `{}`.
- **Limites** — la route d'envoi seulement ; le `CLAUDE.md` de la personne n'est vérifié que par le
  statut, pas par son contenu.
</details>

### `page-guard : path spellings — ./, %2e, double slash, case, trailing dot, a link, a folder — refused`

Une page ne doit pas atteindre les réglages de Claude en écrivant le chemin d'une façon que la règle
n'a pas prévue.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — 13 requêtes d'une page (envois dans `.claude%2F.`, `%2eclaude`, `.claude%2F%2F`,
  `notes%2F..%2F.claude`, `.CLAUDE`, un point final, un lien vers `.claude`, `.claude/agents`, un
  `.mcp.json`, trois DELETE et un PUT sur la route de liste) donnent chacune 403 `page-refused` ;
  aucun `settings.local.json`, `pirate.md` ni `.mcp.json` n'est apparu.
- **Données** — `work/notes/raccourci`, un lien vers `work/.claude`.
- **Limites** — le PUT sur `/api/files` vise une route qui n'écrit rien ; l'absence des fichiers
  montre que rien n'a été écrit, pas que la garde en est la raison.
</details>

### `page-guard : the token route is refused to a page, both methods`

Une page ne doit jamais lire ni remplacer votre token Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis une page, GET et POST `/api/token` → 403 ; depuis la personne, GET → 200.
- **Données** — une doublure du stockage du token, sans token.
- **Limites** — le corps du 200 n'est pas lu.
</details>

### `page-guard : what the person may do stays open to a page — reads, uploads, params, deletes elsewhere`

La garde ne doit pas casser les pages : lire, envoyer, enregistrer les Réglages et exporter restent
ouverts.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — depuis une page : lister `.claude` → 200, un envoi dans `uploads` → 201, dans
  `.claude/skills` → 201 ; `pageRefusal` vaut `''` pour un PUT de réglages et un POST d'export, un
  refus pour une autre route d'animation ; supprimer `uploads/a.txt` → 200, disparu.
- **Données** — `pageRefusal` appelé avec des objets qui imitent une requête.
- **Limites** — réglages et exports passent par la fonction seule, pas par une requête ; une page
  qui écrit un skill est figée comme permise.
</details>
