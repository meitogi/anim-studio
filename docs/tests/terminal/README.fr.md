> English : [README.md](README.md)

# Terminal — les tests (`test/terminal/`)

Ces tests protègent l'onglet Terminal : seul `claude` y tourne, avec le token dans son
environnement et nulle part ailleurs, derrière les contrôles d'origine et d'hôte de la page. Le
vrai serveur tourne dans le processus du test ; le PTY est une doublure, sauf au dernier test, où
le vrai node-pty lance un faux `claude`.

Page de la fonctionnalité : [terminal](../../features/terminal/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

## `test/terminal/terminal.test.mjs`

`server/terminal.mjs` derrière le vrai `server/server.mjs`, lancé dans le processus du test ; le
WebSocket du terminal piloté comme la page le pilote.

### `terminal env : the token, the scrub, a terminal type — and nothing else of the server`

Le processus du terminal doit recevoir le token, et jamais les secrets du serveur ni une clé d'API.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `terminalEnv` donne le token dans `CLAUDE_CODE_OAUTH_TOKEN`, `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` `'1'`, `TERM` `'xterm-256color'`, `PATH` `'/usr/bin'` ; `SECRET_OF_SERVER` et `ANTHROPIC_API_KEY` sont absents.
- **Données** — un environnement de base `{ PATH, HOME, SECRET_OF_SERVER, ANTHROPIC_API_KEY }` ; un faux token `sk-ant-oat01-TESTONLY-…`.
- **Limites** — deux variables seulement sont vérifiées absentes : une autre qui fuirait passerait ; `HOME` n'est vérifié ni dans un sens ni dans l'autre.
</details>

### `terminal : /ws/terminal refuses a foreign Origin, a missing Origin and a foreign Host`

Une page web ouverte ailleurs ne doit jamais obtenir un terminal Claude qui détient le token de la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — trois connexions à `/ws/terminal` — origine `http://evil.example`, sans origine, hôte et origine `evil.example:<port>` — répondent 403, et aucun PTY n'est lancé.
- **Données** — le serveur dans le processus ; une doublure de PTY qui note ses appels.
- **Limites** — le cas accepté est dans les tests suivants ; le corps de la réponse n'est pas lu.
</details>

### `terminal : no token, no process — the page is told`

Sans token, l'onglet doit le dire au lieu de lancer un `claude` qui échoue.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sans token, le socket reçoit exactement `[{ type: 'no-token' }]`, se ferme avec le code 4001, et rien n'est lancé.
- **Données** — `getToken` qui rend `null` ; origine `http://localhost:<port>`.
- **Limites** — un token collé ensuite n'est pas essayé.
</details>

### `terminal : spawns only claude, token in its env only, resume by uuid, killed with its socket`

L'onglet doit lancer `claude` et rien d'autre, ne reprendre qu'un vrai identifiant de session, et ne jamais laisser de processus derrière lui.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `?cols=120&rows=40` lance un `claude`, arguments `[]`, dossier `/work`, 120×40, le token et le nettoyage dans son environnement, pas dans celui du serveur ; l'entrée `bonjour\r` est écrite telle quelle ; les tailles `-1 × 1e9` et le texte `not json` laissent le dernier redimensionnement à `[80, 24]` ; la sortie arrive en `{ out: … }` ; fermer le socket tue le PTY. `?resume=<uuid>` donne `['--resume', uuid]`, `?resume=--dangerously-skip-permissions` donne `[]` ; un code de sortie 3 envoie `{ type: 'exit', code: 3 }` et ferme avec 1005 ; chaque lancement est `claude`.
- **Données** — la doublure de PTY ; l'identifiant `aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`.
- **Limites** — le redimensionnement valide 90×30 est écrasé par l'invalide avant d'être lu : il n'est jamais vu seul ; la vérification du « tué » repose sur une attente de 30 ms.
</details>

### `terminal : a session running a turn in the chat is not resumed — the pane says why, nothing spawned ; another one is`

Deux processus Claude écrivant la même session à la fois la corrompraient ; le panneau doit l'expliquer à la place.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — reprendre la session occupée ne lance rien et le panneau reçoit exactement `{ out: '\r\n' + BUSY_RESUME + '\r\n' }`, un texte qui commence par « Claude travaille dans cette session dans le chat » ; une autre session est reprise avec `['--resume', OTHER]`.
- **Données** — une règle d'occupation `(id) => id === SID` ; deux identifiants de session.
- **Limites** — la session ne se libère jamais pendant que le panneau est ouvert ; seul le début du texte est écrit en dur.
</details>

### `` terminal : real node-pty runs `claude` from PATH with the token, nothing else spawned ``

Les doublures ci-dessus ne prouvent rien sur node-pty lui-même : celui-ci lance un vrai PTY, comme dans le conteneur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — la sortie contient `args=[--resume <uuid>] token=set scrub=1 tty=yes`, jamais la valeur du token, et se termine par `{ type: 'exit', code: 0 }`.
- **Données** — un faux `claude` en script shell dans un dossier temporaire mis en tête du `PATH` ; le vrai node-pty.
- **Limites** — « rien d'autre lancé » n'est pas compté ici ; un node-pty non compilé fait échouer le test au lieu de le sauter ; le vrai Claude Code ne tourne jamais.
</details>
