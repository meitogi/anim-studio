> English : [token.md](token.md)

# `test/token-pin/token.test.mjs`

Les contrôles du token côté serveur, et l'environnement avec lequel Claude Code est lancé.
Chapitre : [README.fr.md](README.fr.md)

## `test/token-pin/token.test.mjs`

Unitaire : `findExpiry` et `checkToken` de `server/token.mjs`, `childEnv` de `server/chat.mjs`, avec
une doublure de fetch qui répond selon l'URL — aucun réseau.

### `expiry is found whatever the field name or format`

Sans lui, Paramètres › Token pourrait n'afficher aucune date d'expiration, ou une fausse, pour un
token dont la réponse nomme la date autrement.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `findExpiry` donne `2027-12-08T00:00:00.000Z` pour `expires_at` (texte ISO),
  `token.expiresAt` (secondes) et `expiry` (millisecondes) ; `null` pour une réponse sans date et
  pour `expires_in: 3600` (une durée n'est pas une date).
- **Données** — cinq objets écrits dans le test.
- **Limites** — seulement ces noms de champ ; secondes contre millisecondes essayé à une seule date ;
  aucune vraie réponse de l'API.
</details>

### `checkToken : refused, valid without expiry, unreachable — never echoes the body`

Un token collé doit être jugé refusé, valide ou inconnu à raison, et le token ne doit jamais revenir
dans ce que le serveur rapporte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/api/oauth/validate` qui répond 401 donne `state: 'refused'` ; 200 plus le profil
  donne `state: 'valid'`, `expiresAt: null`, `account: 'a@b.c'`,
  `plan: 'claude_max · default_claude_max_20x'`, `validateFields: ['account_uuid', 'scopes']` ; une
  erreur `fetch failed` donne `state: 'unknown'` ; le JSON du résultat refusé ne contient pas le
  token.
- **Données** — le faux token `sk-ant-oat01-TESTONLY-not-a-real-token-000000000000` ; une doublure
  de fetch qui répond selon l'URL exacte (URL inconnue : 404) ; le corps du 401 renvoie le token
  exprès.
- **Limites** — la doublure ignore la méthode et les en-têtes : ce qui part chez Anthropic n'est
  pas vu ; « inconnu » n'est atteint que par une erreur levée, pas par un 5xx ; le contrôle « pas
  d'écho » ne porte que sur le résultat refusé.
</details>

### `checkToken : a setup-token (inference scope only) is judged by a token count, not by the 403 of /validate`

Un token créé par `claude setup-token` serait sinon affiché refusé, alors que Claude Code
l'accepte.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/validate` qui répond 403 `permission_error`, puis `/v1/messages/count_tokens` qui
  répond 200 donne `state: 'valid'`, `inferenceOnly: true`, `expiresAt: null` ; count_tokens en 401
  donne `state: 'refused'`, `reason: 'HTTP 401'` ; 529 donne `state: 'unknown'` ; aucun des trois
  résultats ne contient le token.
- **Données** — la même doublure de fetch ; les corps 403 et 401 renvoient le token.
- **Limites** — la requête count_tokens elle-même (méthode, corps) n'est pas regardée ; 529 est le
  seul 5xx essayé.
</details>

### `the token goes to the child env only, with the scrub, and nothing else leaks in`

Le token doit atteindre le processus de Claude Code et rien d'autre : ni l'environnement du serveur,
ni d'autres secrets du conteneur.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `childEnv` donne `CLAUDE_CODE_OAUTH_TOKEN` = le token,
  `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1'`, garde `HTTPS_PROXY: 'http://gateway:3128'`, retire
  `AWS_SECRET_ACCESS_KEY` ; l'objet source garde `'stale'` ; `process.env` n'a pas de token.
- **Données** — un environnement écrit dans le test : `PATH`, `HOME`, `HTTPS_PROXY`,
  `AWS_SECRET_ACCESS_KEY: 'nope'`, un ancien `CLAUDE_CODE_OAUTH_TOKEN: 'stale'`.
- **Limites** — un seul secret étranger essayé ; le nettoyage est la valeur du drapeau, pas ce que
  les sous-processus de Claude Code reçoivent vraiment.
</details>
