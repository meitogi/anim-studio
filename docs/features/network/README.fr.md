> English : [README.md](README.md)

# Sites autorisés (`network`)

![Claude, dans le conteneur app sans route vers internet, demande un site sur le port 443 au proxy de la passerelle ; le proxy vérifie la liste des sites autorisés et ouvre un tunnel vers le site, ou refuse et inscrit le site sur la page « Sites autorisés », où « Autoriser » l'ajoute à la liste ; l'en-tête du studio montre combien de refus attendent](schema.png)

Claude ne joint internet que par la passerelle, et seulement les sites d'une liste : les
services d'Anthropic, npm, quelques bibliothèques de ressources gratuites. Le reste est refusé et affiché
sur « Sites autorisés », une page que Claude ne peut pas joindre, où tu peux autoriser un site
pour cette session ou toujours.

## Comment ça s'imbrique

### Le déroulé

Les numéros sont ceux des flèches du schéma.

1. **CONNECT site:443** — le conteneur `app` est sur un réseau interne sans route vers
   l'extérieur ; ses programmes, Claude Code et ses commandes, passent par le proxy de la
   passerelle (`HTTPS_PROXY=http://gateway:3128`). Le proxy voit le nom du site et le port,
   jamais le contenu (TLS n'est pas ouvert).
2. **Vérifie** — seulement le port 443 ; jamais une adresse privée, écrite telle quelle ou donnée
   par le DNS ; puis le site doit être sur la liste : la liste de base de l'image, plus ce que tu
   as autorisé, moins ce que tu as retiré. Une requête `http://` en clair est refusée aussi.
3. **Autorisé : un tunnel** — le proxy se connecte à l'adresse même qu'il a vérifiée, et fait
   passer les octets dans les deux sens.
4. **Ou refusé : inscrit** — l'outil de Claude reçoit « anim-studio gateway: access to <site> is
   blocked. », avec une ligne qui lui dit de te demander ; la passerelle compte la tentative.
   L'en-tête du studio affiche « Sites autorisés » avec le nombre de sites en attente.
5. **« Autoriser »** — la page liste les « Sites bloqués » avec la raison et les « Déjà
   autorisés » avec « Retirer ». Un site refusé parce qu'absent de la liste reçoit « Autoriser
   (cette session) » et « Autoriser (toujours) » ; une adresse privée, un autre port ou du HTTP
   en clair ne s'autorisent jamais (« jamais autorisé »).

La vérification du token sort aussi par là, vers `api.anthropic.com`.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| Le proxy | le conteneur `gateway`, port 3128, côté interne seulement | vérifie et fait passer les connexions de Claude |
| « Sites autorisés » | le conteneur `gateway`, port de la page + 2, côté extérieur seulement | les refus, les sites autorisés, « Autoriser », « Retirer » |
| Le proxy inverse | le conteneur `gateway`, le port de la page et + 1 | transmet le studio et l'aperçu à `app` ; « anim-studio démarre… » en attendant |
| Le lien de l'en-tête | la page du studio | « Sites autorisés » et son compte, toutes les 10 s |

### Les données

La liste de base est dans l'image ; « toujours » et « Retirer » vont dans un fichier du volume
`gateway-data`, qui survit à `down`. Une autorisation de session et les refus vivent dans la
mémoire de la passerelle jusqu'à son redémarrage. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `gateway/gateway.mjs` — sans dépendance npm. `createProxy()` (CONNECT), `createState()` (la
  liste, les refus, `allow()`, `remove()`, `persist()`), `isPrivateAddress()`, `hostMatches()`,
  `validHost()`, `createAdmin()` (la page et son API), `createReverseProxy()`,
  `detectAddresses()` (quel côté est interne).
- `gateway/allowlist.txt` — la liste de base, un site et sa raison par ligne ; `*.example.org`
  couvre les sous-domaines seulement.
- `gateway/network.html`, `network.js`, `network.css` — la page ; elle lit `/api/state` toutes les 5 s.
- `gateway/Dockerfile` — `node:26-slim`, tourne en `node`.
- `gateway/update.mjs` — l'arrière du bouton « Mettre à jour » (`/_gateway/update`, le volume
  `app-code`) : il vit dans la passerelle, sa page est celle de `version`.
- Hors de la fonctionnalité : les services `gateway` et `app` de `compose.yaml` (réseaux, ports
  sur 127.0.0.1 seulement, `gateway-data`), les variables de proxy dans le `Dockerfile` de
  l'app, `childEnv()` dans `server/chat.mjs`, `pollNetwork` dans `web/app.js`, `server/token.mjs`.

### Formats

- Le fichier de la liste, l'API de la page, les réponses du proxy : [DATA.md](DATA.md).
- Adresses privées : les blocs IPv4 réservés (10/8, 127/8, 172.16/12, 192.168/16, 100.64/10…) et
  toute IPv6 hors de `2000::/3` (ou dans `2001:db8::/32`) ; une IPv4 écrite en IPv6 est jugée en IPv4.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/network/](../../tests/network/README.fr.md)
- `test/network/gateway.test.mjs` — la liste livrée, la correspondance des sites, les adresses
  privées, la règle d'origine, session et toujours, les refus CONNECT par raison, le tunnel vers
  l'adresse vérifiée, les en-têtes de la page, le proxy inverse et ses pages de démarrage et de blocage.
- `test/version/version.test.mjs` — `/_gateway/version` sur l'origine de la page seulement.
- `test/token-pin/token.test.mjs` — les variables de proxy passées à Claude Code (`childEnv()`).
- Pas testé : la page elle-même (`network.js`), le lien de l'en-tête, `POST /api/remove`, le refus
  du HTTP en clair, `detectAddresses()`, un `allowlist.json` cassé au démarrage.

### Invariants

- La page qui autorise des sites n'écoute que du côté extérieur : Claude ne peut pas s'ajouter un site.
- Jamais un autre port que 443, jamais une adresse privée, quoi que dise la liste.
- Le tunnel va à l'adresse vérifiée, pas à une nouvelle résolution du nom.
- Chaque changement sur la page exige un Host de bouclage et l'origine de la page elle-même.

</details>
