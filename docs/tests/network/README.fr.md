> English : [README.md](README.md)

# Network — les tests (`test/network/`)

Ces tests protègent la passerelle, le seul chemin de Claude vers internet : la liste d'hôtes
livrée, le refus des adresses privées, le proxy CONNECT, l'API de la page « Sites autorisés » et le
proxy inverse devant le studio. Des tests unitaires sur ses fonctions, puis les vrais proxys sur
des ports locaux, avec un DNS de substitution.

Page de la fonctionnalité : [network](../../features/network/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

## `test/network/gateway.test.mjs`

`gateway/gateway.mjs` : ses fonctions dans Node, puis son proxy CONNECT, sa page d'administration
et son proxy inverse lancés dans le processus du test, sur des ports libres.

### `the shipped allowlist parses to hosts only, every line justified`

Une ligne cassée ou inexpliquée dans la liste ouvrirait ou fermerait internet à Claude sans que personne le voie.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `parseAllowlist` du vrai fichier contient `api.anthropic.com` et `registry.npmjs.org` ; chaque hôte passe `validHost` ; chaque ligne hors commentaire porte un `#` suivi de texte.
- **Données** — le `gateway/allowlist.txt` livré.
- **Limites** — deux hôtes seulement sont nommés : un hôte retiré passe ; « justifiée » veut dire du texte après `#`, pas une vraie raison.
</details>

### `host matching : exact, wildcard, no suffix tricks`

Sans lui, `evilapi.anthropic.com` ou `api.anthropic.com.evil.net` pourraient passer pour un hôte autorisé.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `hostMatches` avec `['api.anthropic.com', '*.example.org']` : vrai pour `api.anthropic.com` et `cdn.example.org` ; faux pour `evilapi.anthropic.com`, `api.anthropic.com.evil.net`, `example.org`, `badexample.org`.
- **Données** — des hôtes écrits dans le test.
- **Limites** — ni majuscules, ni point final, ni port en entrée ; seule la forme `*.domaine`.
</details>

### `private addresses`

Claude ne doit jamais atteindre la machine, le réseau local ou une adresse de métadonnées cloud par la passerelle.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `isPrivateAddress` est vrai pour 13 adresses (`10.1.2.3`, `127.0.0.1`, `172.16.0.1`, `172.31.255.255`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `::1`, `fe80::1`, `fd00::1`, `::ffff:10.0.0.1`, `224.0.0.1`), faux pour `1.1.1.1`, `160.79.104.10`, `172.32.0.1`, `2606:4700::1111`, `::ffff:8.8.8.8`, et vrai pour `not-an-ip` (refus dans le doute).
- **Données** — des adresses écrites dans le test.
- **Limites** — chaque plage est sondée en un ou deux points ; la forme IPv6 mappée avec une adresse privée et une publique seulement.
</details>

### `CONNECT targets`

Le proxy lit l'hôte et le port demandés ; une cible mal lue ferait vérifier un hôte et en appeler un autre.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `splitTarget('Example.COM:443')` donne `{ host: 'example.com', port: 443 }`, `'[::1]:443'` donne `{ host: '::1', port: 443 }`, `'nonsense'` donne `null`.
- **Données** — trois chaînes écrites dans le test.
- **Limites** — pas de port hors limites, pas d'hôte sans port à part `nonsense`.
</details>

### `Origin rule : loopback Host, Origin equal to Host for writes`

Une autre page web ouverte dans le navigateur ne doit pas pouvoir autoriser un site à la place de la personne.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `originAllowed` pour une écriture : vrai pour l'hôte `localhost:26302` avec l'origine `http://localhost:26302` ; faux pour l'origine `http://localhost:26300`, sans origine, et pour hôte et origine `evil.example:26302`. Pour une lecture : vrai avec `sec-fetch-site: same-origin`, faux avec `cross-site`.
- **Données** — des objets d'en-têtes, aucune connexion.
- **Limites** — une lecture sans `sec-fetch-site` n'est pas vérifiée ; `127.0.0.1` n'est jamais pris comme hôte.
</details>

### `state : session and permanent additions, base removal, persistence`

« Pour cette session » doit être oublié au redémarrage et « Toujours » gardé ; un hôte de base retiré doit le rester.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — un refus reste en attente jusqu'à `allow('example.com', 'session')` ; puis `allow('example.net', 'always')` et `remove('api.anthropic.com')` ; un second état sur le même fichier autorise `example.net`, ni `example.com` ni `api.anthropic.com`, jusqu'à ce que ce dernier soit réautorisé.
- **Données** — `allowlist.json` dans un dossier temporaire ; hôtes de base `['api.anthropic.com']`.
- **Limites** — le contenu du fichier n'est jamais lu ; un fichier absent ou corrompu n'est pas essayé.
</details>

### `CONNECT proxy refuses : unknown host, other port, private IP, name resolving to private`

C'est la promesse centrale de la passerelle : rien hors de la liste, aucun autre port, aucune adresse privée, même derrière un nom.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — CONNECT vers `example.com:443`, `api.anthropic.com:80`, `10.0.0.1:443`, `[::1]:443`, `rebind.test:443` répond ` 403 ` à chaque fois ; les refus valent `not-allowed`, `port`, `private-address` ×3 ; un seul est en attente (celui qu'une personne pourrait autoriser).
- **Données** — hôtes de base `api.anthropic.com`, `rebind.test` ; un DNS de substitution qui répond `10.0.0.5` pour tout nom ; le proxy sur un port libre.
- **Limites** — le vrai résolveur ne tourne jamais ; seule la ligne de statut est lue.
</details>

### `CONNECT proxy tunnels an allowed host to the address it checked`

Le proxy doit appeler l'adresse qu'il a vérifiée, pas résoudre le nom une seconde fois (une faille de « DNS rebinding »).

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — CONNECT vers `echo.test:443` répond ` 200 ` et la connexion part vers `93.184.216.34:443`, l'adresse rendue par le DNS de substitution.
- **Données** — un serveur écho local ; `net.connect` remplacé le temps du test pour noter la cible et joindre l'écho.
- **Limites** — aucun octet ne traverse le tunnel : le relais lui-même n'est pas prouvé ; le serveur écho reste ouvert.
</details>

### `admin API : own Origin only, never framed, Host must be loopback`

« Sites autorisés » est l'endroit où l'on autorise un site : seule cette page peut changer la liste, et elle ne peut pas être encadrée.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `POST /api/allow` répond 403 pour l'origine `http://localhost:26300`, `http://evil.example`, et un hôte étranger avec son origine, et rien n'est autorisé ; sa propre origine avec `{ host: 'example.com', scope: 'session' }` répond 200 et l'autorise ; `{ host: 'bad host!' }` répond 400 ; `GET /` envoie `frame-ancestors 'none'` et `x-frame-options: DENY`.
- **Données** — un état où `example.com` a été refusé ; la page d'administration sur un port libre.
- **Limites** — seul `/api/allow` est essayé, jamais la portée `always` ; un hôte étranger avec une origine locale non plus.
</details>

### `reverse proxy : HTTP and WebSocket reach the app untouched, status counts refusals`

La page atteint le studio par ce proxy : un en-tête changé ou un WebSocket perdu casserait toute la page.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `GET /x?y=1` arrive à l'app comme `127.0.0.1:<port> http://localhost:26300 /x?y=1` (hôte, origine, URL) ; `/_gateway/status` répond `{ refusals: 1 }` ; un WebSocket vers `/ws` reçoit `hello http://localhost:26300`.
- **Données** — une app qui renvoie ce qu'elle reçoit, avec un serveur WebSocket, sur un port libre ; un refus dans l'état.
- **Limites** — un seul message WebSocket, pas de trame binaire ; l'app n'est fermée que si toutes les assertions passent.
</details>

### `reverse proxy : app down → « démarre » ; down for more than 30 s → the likely cause (folder moved), its folder and both install lines ; up again → the app`

Quand le studio ne démarre pas, la page doit dire pourquoi et donner la ligne qui répare, pas une erreur vide.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les lignes d'installation sont celles de `web/version.js` ; `STUCK_AFTER` vaut 30 000 ms. App arrêtée : 502 avec « anim-studio démarre… », rechargement toutes les 2 s, encore à +30 000 ms ; à +30 001 ms « Le studio ne démarre pas. », le dossier échappé (`&#60;animations&#62;`), la phrase pour le remettre en place, les deux lignes d'installation (`&` échappé), rechargement 15 s ; sans dossier connu « déplacé, renommé ou supprimé. ». Une app partie depuis plus de 30 s affiche « ne démarre pas », répond `app` dès qu'elle revient sur son port, et une nouvelle panne repart à « démarre… ».
- **Données** — une horloge que le test avance (aucune vraie attente) ; le dossier `/Users/kev/Mes <animations>/anim-studio` ; un port fermé ; de petites apps.
- **Limites** — l'échappement n'est essayé que sur `<`, `>`, `&` ; une pause de 20 ms ; le port fermé est supposé rester libre.
</details>
