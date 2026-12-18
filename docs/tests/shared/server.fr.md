> English : [server.md](server.md)

# `test/shared/server.test.mjs`

Les premières promesses du serveur : seule la page de la personne lui parle, Claude ne tourne jamais sans token, et le token ne ressort jamais. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/server.test.mjs`

`server/origin.mjs` dans Node ; `server/chat.mjs` avec une doublure du SDK Agent (« pas plus riche que celui du SDK ») ; le vrai `server/server.mjs` lancé dans le processus du test, avec `server/token.mjs` et une doublure de `fetch`.

### `origin : Host must be loopback, writes need Origin === http://Host`

Ces deux règles tiennent tous les autres sites web, et le « DNS rebinding », loin de l'API du studio.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `hostAllowed` : vrai pour `localhost:26300` et `127.0.0.1:27000`, faux pour `evil.example:26300`. `originAllowed` pour une écriture : vrai pour l'origine `http://localhost:26300` sur cet hôte, faux pour `http://localhost:26301`, pour `null`, sans origine ; pour une lecture : vrai avec `sec-fetch-site: same-origin`, faux sans en-tête.
- **Données** — des objets d'en-têtes écrits dans le test.
- **Limites** — pas d'hôte `[::1]`, pas d'hôte sans port ; une lecture `cross-site` est essayée dans le test HTTP plus bas.
</details>

### `chat : no token, no Claude`

Sans token, le chat doit le dire, pas lancer une requête au SDK qui échoue à mi-chemin.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — envoyer `bonjour` sans token donne exactement `[{ type: 'error', message: 'no-token' }]`, et la doublure du SDK n'est jamais appelée.
- **Données** — la doublure du SDK, un client qui enregistre.
- **Limites** — les autres messages envoyés entre-temps (le `state`) ne sont pas vérifiés.
</details>

### `chat : streams, relays AskUserQuestion, and the answer reaches the tool input`

Le cœur du chat : le texte arrive au fil de l'eau, les questions de Claude atteignent la page, et la réponse de la personne atteint Claude.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — le SDK reçoit le prompt `une animation`, `bypassPermissions`, le dossier `/work` et le token dans son environnement ; la page reçoit le fragment `Je `, une question « Quel fond ? » ; un onglet ouvert ensuite la voit en attente ; la réponse `Vert` revient au SDK en `allow` avec `answers: { 'Quel fond ?': 'Vert' }` et l'en-tête `Fond` de la question ; un résultat, puis `busy` faux et l'identifiant de session ; rien de ce qui part vers la page ne contient le token.
- **Données** — la doublure du SDK : un `init`, un fragment de flux, une question à choix unique (Noir, Vert), un texte, un succès.
- **Limites** — une question, à choix unique ; l'arrêt (`interrupt`) ne tourne pas ici ; une attente fixe de 10 ms.
</details>

### `chat : resume restarts on the chosen session and replays its text`

Choisir une session à gauche doit montrer sa conversation, et le message suivant doit continuer cette session.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `resume` avec `not-a-uuid` n'envoie pas d'historique ; avec un uuid, l'historique vaut `[{ role: 'user', text: 'avant' }, { role: 'assistant', text: 'réponse' }]`, l'appel d'outil écarté ; le `send` suivant demande au SDK de reprendre cette session.
- **Données** — deux messages enregistrés, celui de l'assistant avec un texte et un `tool_use`.
- **Limites** — une session sans message enregistré n'est pas essayée.
</details>

### `HTTP : foreign Origin refused, token kept out of responses, only web/ files served`

Un token collé ne doit pouvoir être rangé que depuis la page, être lu par personne, et le serveur ne doit rien servir hors de `web/`.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `POST /api/token` depuis `http://evil.example` répond 403 et ne range rien ; depuis la page il répond 200, range le token, prévient le chat une fois, et la réponse ne le contient pas ; `GET /api/token` ne le contient jamais, et répond 403 en `cross-site` ; `/` envoie `frame-ancestors 'none'` ; `/../package.json` répond 404 ; l'hôte `evil.example` reçoit 403.
- **Données** — `createTokenStore` avec une doublure de `fetch` qui répond 404 à tout ; un faux token.
- **Limites** — seul un `../` brut est essayé, pas `%2e%2e`.
</details>

### `WebSocket : refused from a foreign Origin`

Le WebSocket du chat porte tout ce que fait Claude : un autre site ne doit pas l'ouvrir.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `/ws` depuis `http://evil.example` répond 403 ; depuis l'origine de la page, le premier message arrive.
- **Données** — le serveur dans le processus ; une doublure de chat qui envoie `{"type":"state"}` à l'arrivée.
- **Limites** — `/ws` seulement ; un hôte étranger avec une bonne origine est essayé dans `test/terminal/terminal.test.mjs`, pour le terminal.
</details>
