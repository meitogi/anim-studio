> English : [README.md](README.md)

# Pages (`pages`)

![La liste Pages ouvre une page dans son propre onglet, dans un cadre sur l'origine d'aperçu ; la page lit et écrit son propre dossier work/pages/<nom>/ par l'API de fichiers des pages, et demande le reste au studio par le pont, dont les appels /api portent X-Anim-Page pour que le garde des pages du serveur n'autorise que ce qu'une page peut faire](schema.png)

Les pages sont de petits outils web que Claude fabrique pour toi dans `work/pages/<nom>/` — un
sélecteur, un vérificateur, un carnet. Chacune s'ouvre dans son propre onglet. Une page garde ses
fichiers dans son dossier, et peut demander davantage au studio (lister les animations, écrire un
fichier, lancer une session) par un pont gardé.

## Comment ça s'imbrique

Le schéma n'est pas une suite : une page a deux façons de sortir de son cadre.

- **Ouvrir** — le bouton « Pages » liste les pages (les plus récentes d'abord) ; « Toutes les
  pages » ouvre l'onglet Pages, `P` aussi. Une page s'ouvre dans son propre onglet, depuis la
  liste, une carte du chat « Page prête : [titre](/pages/<nom>/) », une pastille `@` ou la liste
  « + ». Elle tourne dans un cadre sur l'origine d'aperçu, comme une animation, sous une politique
  de sécurité du contenu qui ne la laisse rien envoyer hors du navigateur. « Recharger » la recharge.
- **Son propre dossier** — avec `readFile()` et `writeFile()` de `/pages-runtime.js`, la page lit
  et écrit des fichiers dans `work/pages/<nom>/` par l'API de fichiers des pages de l'origine
  d'aperçu : 16 Mio par fichier, aucun lien symbolique, jamais au-dessus du dossier. Elle peut
  aussi lire tout `work/`.
- **Le pont** — pour le reste, la page demande à la page du studio (`pages:call`). Le pont vérifie
  les arguments, te demande avant toute suppression (« La page « nom » le demande. »), et appelle
  les routes du studio avec l'en-tête `X-Anim-Page`. Il peut lister et ouvrir les animations,
  écrire des Réglages, écrire ou envoyer des fichiers dans `work/`, mettre un export en file,
  écrire dans la zone de saisie, ouvrir une nouvelle session avec un prompt (jamais envoyé à ta
  place), et gérer les projets.
- **Le garde** — sur le serveur du studio, un appel avec `X-Anim-Page` peut toujours lire, mais
  jamais toucher au token, jamais écrire dans le dossier de Claude, jamais supprimer de sessions,
  jamais écrire un fichier protégé (les réglages de Claude, ses agents…) ; une route d'écriture
  que le garde ne connaît pas est refusée.

### Les pièces

| Pièce | Où elle tourne | Ce qu'elle fait |
|---|---|---|
| La liste et les onglets Pages | la page | le menu de l'en-tête, l'onglet Pages, un cadre par page |
| La page | un cadre sur l'origine d'aperçu | l'outil lui-même, avec `/pages-runtime.js` |
| L'API de fichiers des pages | le conteneur `app`, origine d'aperçu | `/_pages/<nom>/files/…` en lecture et écriture, `/_pages/<nom>/work/…` en lecture |
| Le pont | la page du studio | relaie les appels d'une page, demande avant de supprimer |
| Le garde des pages | le conteneur `app` | refuse sur `/api/` ce qu'une page ne peut pas faire |

### Les données

Les données d'une page sont les fichiers de son dossier. Le studio ne garde aucune liste : il lit
`work/pages/` à chaque demande. Formes : [DATA.md](DATA.md).

## Technique

<details>
<summary>Fichiers, fonctions, formats, tests</summary>

### Fichiers

- `server/pages.mjs` — `listPages(work)` (les dossiers avec un `index.html`, titre lu dans les
  64 premiers Ko), `handlePagesList()` (`GET /api/pages`), `handlePagesApi()` : `pageRoot()`,
  `ownPath()`, `readOwn()`, `writeOwn()` (fichier temporaire renommé), `deleteOwn()`, `readWork()`.
- `server/page-guard.mjs` — `pageRefusal(req, path, work)`, `writeTarget()` (les routes d'écriture
  permises à une page et le fichier que chacune touche), `isProtected()`.
- `web/pages.js` — la liste, le menu de l'en-tête, `ensure()` (l'onglet et le cadre d'une page).
- `web/page-bridge.js` — `FNS` (chaque fonction qu'une page peut appeler), `answer()`,
  `confirmed()`, `writable()`, `api()` (ajoute `X-Anim-Page`).
- `runtime/pages-runtime.js` — `readFile`, `writeFile`, `listFiles`, `deleteFile`, `readWork`,
  `listWork`, et une fonction par appel du pont (par son `ask()` privé) ; première ligne `pages-runtime 3`.
- `template/pages/exemple/` — « Carnet de notes », la page d'exemple.
- Hors de la fonctionnalité : `startPreview()` et sa politique dans `server/gallery.mjs`,
  `confirmBox()` dans `web/confirm.js`, `newSession()` et `compose()` dans `web/app.js`, `anim:carry`
  dans `web/drafts.js` (le prompt de `startSession` attend que la nouvelle session soit affichée, puis va dans sa zone).

### Formats

- Les routes, les messages du pont : [DATA.md](DATA.md).
- Le cadre d'une page : `sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"`.
- Limites du pont : un prompt 20 000 caractères, un nom 255, un titre de projet 120.

### Tests

- Le cahier de tests, chaque test expliqué (pourquoi, ce qu'il vérifie, ses limites) : [tests/pages/](../../tests/pages/README.fr.md)
- `test/pages/pages.test.mjs` — la page sous sa politique, l'API de fichiers (écrire, lire,
  lister, supprimer, refus), `/work` en lecture seule, `GET /api/pages`, le runtime contre le
  vrai serveur.
- `test/pages/page-guard.test.mjs` — chaque chemin protégé, le dossier de Claude, le token, les
  graphies de chemin, les écritures permises.
- `test/pages/page-bridge.test.mjs` — les autres cadres ignorés, chaque famille d'appels, le refus
  à trois sessions, les confirmations, les écritures protégées refusées avant toute requête.
- `test/pages/pages-dom.test.mjs` — la carte « Page prête » et l'onglet Pages.
- Pas testé : `downloadFile()`, la page d'exemple `template/pages/exemple/`.

### Invariants

- Une page ne tourne que sur l'origine d'aperçu, jamais dans la page du studio.
- L'API de fichiers n'écrit que dans le dossier que son adresse nomme, jamais à travers un lien.
- Une page n'atteint jamais le token, n'écrit jamais dans le dossier de Claude ni un fichier protégé, ne supprime jamais de session.
- Chaque suppression qu'une page demande au studio attend ton accord (dans son propre dossier,
  `deleteFile()` ne demande pas) ; un prompt qu'une page prépare n'est jamais envoyé à ta place.

</details>
