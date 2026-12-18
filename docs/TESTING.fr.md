> English : [TESTING.md](TESTING.md)

# Tests — ce qui est testé, à quel niveau, et ce qui ne l'est pas

```
npm test                              toute la suite : 56 fichiers, environ 26 s
node --test test/network/gateway.test.mjsun seul fichier
npm run gate -- --base main           format, style, et seulement les tests que le changement atteint
```

Le hook de pré-commit lance le kit de règles sur les fichiers indexés, et toute la
suite quand du code a changé. Aucun test n'appelle Claude : aucun n'a besoin d'un
token, aucun ne coûte quoi que ce soit.

## Files

- [test/](../test/) — un `*.test.mjs` par sujet, à plat pour l'instant ; les tests de chaque fonctionnalité iront dans `test/<feature>/`
- [test/tabs-dom.mjs](../test/tabs-dom.mjs) — l'aide des tests d'écran : `web/tabs.js` chargé dans une fenêtre jsdom
- [test/mock-api/mock.mjs](../test/mock-api/mock.mjs), [test/compose.mock.yaml](../test/compose.mock.yaml), [test/ws-client.mjs](../test/ws-client.mjs) — le niveau « fausse API »
- [features/README.md](features/README.md) — quels tests nomment les fichiers de quelle fonctionnalité, écrit par `scripts/feature-map.mjs`
- [dev/rules/tests.fr.md](dev/rules/tests.fr.md) — comment écrire un test, et comment le kit choisit ceux qu'il lance

## Les niveaux

| Niveau | Fichiers | Ce qui tourne | Ce qu'il ne peut pas voir |
|---|---|---|---|
| **1. Unitaire** | 20 | Un module, dans Node : l'analyse des messages, l'état des onglets, la moyenne du flou de mouvement, `bootstrapWork` sur un dossier temporaire, le relais du chat avec une doublure scriptée de l'Agent SDK (`scriptedQuery`), `runtime/check.mjs` avec le vrai gsap. Et les contrôles de texte : fichiers compose, scripts d'installation, README, profil seccomp. | Tout ce qui demande HTTP, un DOM ou Claude Code. |
| **2. Écrans dans jsdom** | 20 | Les vrais `web/*.js` et `index.html` de la page, chargés dans jsdom comme des scripts classiques (imports retirés, ce qu'ils importent fourni en globales) ; `fetch` et le WebSocket sont des doublures. Clics, touches, ce que montre le DOM. | La mise en page et le rendu CSS, le canvas, WebCodecs, une vraie iframe sur l'origine d'aperçu, le vrai focus. Une règle de style qui cache un bouton passe ici. |
| **3. Intégration dans le processus** | 16 | Le vrai serveur (`server/server.mjs`) ou la vraie passerelle, démarrés dans le processus du test sur un port libre, pilotés par de vraies requêtes HTTP et WebSocket sur un `work/` temporaire. Contrôles d'Origin, API des fichiers, gestion du token, proxy à liste de sites. | Claude Code lui-même (le SDK est une doublure), Docker, le bac à sable, les deux réseaux. |
| **4. Compose avec fausse API** | à la main | Les deux conteneurs, le vrai Claude Code, branché sur une imitation scriptée de l'API Messages. Le seul niveau où le bac à sable, la passerelle et le trajet du token sont réels. | Le comportement d'un vrai modèle. Lancé ni par `npm test` ni par le hook. |
| **5. Suites navigateur** | à venir | Un vrai Chromium qui pilote le studio en marche : export, vignettes, mise en page, origine d'aperçu. Elles iront dans `test/browser/`, derrière `npm run test:browser`. | Aujourd'hui, rien dans le dépôt ne pilote un vrai navigateur. |

Reconnaître le niveau d'un fichier aujourd'hui : il importe `jsdom` (2) ; il démarre
un serveur et l'appelle (3) ; sinon 1. Le kit de règles compte les 56 dans son
« L1 » : ses niveaux vont par dossier (`tests.layers` dans
[rules.config.mjs](../tools/gate/rules.config.mjs)), et les tests sont à plat.

**Un test d'écran retire les imports avec une seule expression régulière**,
`/^import\b[^'"]*['"][^'"]*['"]/gm` : elle résiste à un import que le formateur a
coupé sur plusieurs lignes. Garde exactement cette forme dans un nouveau test
d'écran.

### Le niveau « fausse API », à la main

```
docker compose -p anim-studio -f compose.yaml -f test/compose.mock.yaml up -d
node test/ws-client.mjs '{"type":"send","text":"ASK"}'
docker compose -p anim-studio up -d --remove-orphans
```

La dernière commande revient à la vraie API. Le dernier texte envoyé choisit le
script de l'imitation : `ASK` (un AskUserQuestion), `ENV` (un appel Bash qui affiche
l'environnement, `/proc/*/environ` et `ls /` — là où un token qui fuit se verrait),
`RUN: <commande>`, `SLOW` (un long flux, pour essayer Stop), `MARKS?` (quels
`CLAUDE.md` Claude Code a envoyés), `PRETE` (une réponse qui finit par une ligne
« Animation prête ») ; tout le reste reçoit une réponse courte. L'imitation
journalise chaque requête : un test peut y chercher un token.

## Le test instable

`test/projects/chat-projects.test.mjs:107`, « chat : a session started in a project loads its
CLAUDE.md, is recorded at init, tags what it made » (ligne 74 avant le reformatage
de l'arbre). Il échoue de temps en temps quand toute la suite tourne en parallèle
sous charge, et passe quand on le relance ou qu'on le lance seul :

```
node --test test/projects/chat-projects.test.mjs
```

La cause n'est pas établie. S'il échoue dans le hook de pré-commit, refais le
commit ; ne saute jamais le hook.

## Non testé

- **Trois fichiers de code qu'aucun test n'atteint** : `gateway/network.js` (le
  script de la page « Sites autorisés »), `scripts/clean-transcript.mjs`,
  `scripts/dev-forward.mjs`. La liste est tenue par le script :
  [features/README.md](features/README.md#not-tested).
- **Les exemples livrés sont lus, jamais lancés.** `test/examples/examples-shipped.test.mjs`
  cherche dans `template/examples/` un token, un nom ou un chemin de la machine qui
  les a faits ; aucun test ne lance ces 13 animations, ni l'enveloppe
  `sucre-bocaux/assets/sucre-100g.csv.js`.
- **Les animations 3D** : `runtime/check.mjs` répond « non vérifiable » pour une
  animation WebGL ; seul le dessin sur canvas 2D est vérifié.
- **Le vrai export** : l'encodage (WebCodecs), le multiplexage (mediabunny) et le
  flou sur un vrai canvas ne tournent dans aucun test ; la file est testée avec une
  doublure de l'encodeur.
- **Les feuilles de style** : chargées par certains tests d'écran, jamais vérifiées
  pour ce qu'elles donnent à l'œil.
- **Les images** : aucun test ne construit le `Dockerfile` ni ne lance `install.sh` /
  `install.ps1` ; leur texte est comparé aux commandes que la page affiche.
- **Claude lui-même** : aucun test n'envoie un vrai message. Ce qu'un vrai modèle
  fait du guide et des skills se juge à la main.
