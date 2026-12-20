> English : [TESTING.md](TESTING.md)

# Tests — ce qui est testé, à quel niveau, et ce qui ne l'est pas

```
npm test                              toute la suite : 70 fichiers, environ 20 s
npm run test:view                     la même, visible : wtf test watch, depuis un autre terminal
npm run test:feature -- projects      le dossier d'une fonctionnalité, test/projects/, par la vue
node --test test/network/*.test.mjs   un dossier, sans la vue (node prend un motif, pas un dossier)
npm run test:browser                  les suites navigateur, contre le studio en marche
npm run gate -- --base main           format, style, et seulement les tests que le changement atteint
npm run gate:release                  avant un tag : le kit depuis le dernier tag, puis les cas du bac à sable dans l'image (-- --full : tout)
```

Le hook de pré-commit lance le kit de règles sur les fichiers indexés, et toute la
suite quand du code a changé. Ses passages se suivent dans `wtf test watch`, comme ceux de
`npm run test:view` (la porte affiche le même rapport). Aucun test n'appelle Claude : aucun n'a besoin d'un
token, aucun ne coûte quoi que ce soit.

## Files

- [test/](../test/) — un dossier par fonctionnalité, nommé comme dans [features/](features/README.md) :
  `test/chat/`, `test/projects/`, `test/preview/`… ; `test/shared/` pour les tests d'aucune
  fonctionnalité en propre (contrôles d'Origin du serveur, carte des fonctionnalités,
  seccomp) ; `test/core-split/` pour la mesure des mises à jour
- [test/browser/](../test/browser/) — les suites navigateur, jamais lancées par `npm test`
- [test/tabs-dom.mjs](../test/tabs-dom.mjs) — l'aide des tests d'écran : `web/tabs.js` chargé dans une fenêtre jsdom
- [test/mock-api/mock.mjs](../test/mock-api/mock.mjs), [test/compose.mock.yaml](../test/compose.mock.yaml), [test/ws-client.mjs](../test/ws-client.mjs) — le niveau « fausse API »
- [features/README.md](features/README.md) — quels tests nomment les fichiers de quelle fonctionnalité, écrit par `scripts/feature-map.mjs`
- [tests/](tests/README.fr.md) — le cahier de tests : chaque test, pourquoi il existe, ce qu'il vérifie, ce qu'il ne voit pas
- [dev/rules/tests.fr.md](dev/rules/tests.fr.md) — comment écrire un test, et comment le kit choisit ceux qu'il lance

Un nouveau test va dans le dossier de sa fonctionnalité ; `npm test` et `test:view`
trouvent `test/*/*.test.mjs`, et `wtf test watch` / `wtf test map` le montrent sous ce
dossier.

## Les niveaux

| Niveau | Fichiers | Ce qui tourne | Ce qu'il ne peut pas voir |
|---|---|---|---|
| **1. Unitaire** | 27 | Un module, dans Node : l'analyse des messages, l'état des onglets, la moyenne du flou de mouvement, `bootstrapWork` sur un dossier temporaire, le relais du chat avec une doublure scriptée de l'Agent SDK (`scriptedQuery`), `runtime/check.mjs` avec le vrai gsap. Et les contrôles de texte : fichiers compose, scripts d'installation, README, profil seccomp. | Tout ce qui demande HTTP, un DOM ou Claude Code. |
| **2. Écrans dans jsdom** | 26 | Les vrais `web/*.js` et `index.html` de la page, chargés dans jsdom comme des scripts classiques (imports retirés, ce qu'ils importent fourni en globales) ; `fetch` et le WebSocket sont des doublures. Clics, touches, ce que montre le DOM. | La mise en page et le rendu CSS, le canvas, WebCodecs, une vraie iframe sur l'origine d'aperçu, le vrai focus. Une règle de style qui cache un bouton passe ici. |
| **3. Intégration dans le processus** | 17 | Le vrai serveur (`server/server.mjs`) ou la vraie passerelle, démarrés dans le processus du test sur un port libre, pilotés par de vraies requêtes HTTP et WebSocket sur un `work/` temporaire. Contrôles d'Origin, API des fichiers, gestion du token, proxy à liste de sites. | Claude Code lui-même (le SDK est une doublure), Docker, le bac à sable, les deux réseaux. |
| **4. Compose avec fausse API** | à la main | Les deux conteneurs, le vrai Claude Code, branché sur une imitation scriptée de l'API Messages. Le seul niveau où le bac à sable, la passerelle et le trajet du token sont réels. | Le comportement d'un vrai modèle. Lancé ni par `npm test` ni par le hook. |
| **5. Suites navigateur** | 32 | Un vrai Chromium (le navigateur de test) qui pilote le studio en marche : onglets, galerie, export, mise en page, origine d'aperçu, le tour d'une version. `npm run test:browser`. | Un vrai modèle (elles utilisent les exemples du studio), le navigateur de la personne. |

Reconnaître le niveau d'un fichier : il construit la page dans jsdom (2) ; il démarre
un serveur et l'appelle (3) ; sinon 1. Le « L3 Screens » du kit de règles est le
niveau 2, trouvé par ce qu'importe un test ou son aide, et son « L4 Browser » est
`test/browser/` (`tests.layers` dans [rules.config.mjs](../tools/gate/rules.config.mjs)) ;
le reste compte dans son « L1 ». Le `tests.map` du kit relie ce que son graphe
d'imports ne voit pas : les fichiers de `web/` que les tests d'écran lisent comme du
texte, les scripts que les tests lancent.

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

### Les suites navigateur

```
npm run test:browser                  toutes, l'une après l'autre
npm run test:browser -- tabs goto     celles nommées
npm run test:browser -- --check       charge chaque suite, sans navigateur
```

Elles demandent le studio lancé depuis ce dossier (`docker compose -p anim-studio up
-d`) et **modifient son `work/`** (elles écrivent des animations, des sessions, des
exports). Les suites qui exportent `meta` sont pilotées par le `e2e.mjs` de
visual-loop dans le navigateur de test, instance `b` (`CDP_INSTANCE` pour une autre) ;
`page-jsdom.mjs` fait tourner la page dans jsdom contre la pile lancée avec la fausse
API ; `gen-animations.mjs` est le générateur que `gallery-scale` demande d'abord. Les
preuves vont dans `.tmp/proofs/<suite>/`.

L'adresse du studio est `STUDIO_URL` (par défaut `http://localhost:26300`) ; l'aperçu
est sur son port + 1, Sites autorisés sur + 2 (`test/browser/env.mjs`). Une suite ne
tourne que si le navigateur de test ouvre cette adresse : sa ligne `origins`
(`agent-browser -i b status`) doit la contenir — les ports du pool du navigateur la
contiennent (25003–25005, la pile lancée avec `ANIM_STUDIO_PORTS=25003-25005`, voir le
`CLAUDE.md` de l'app) :

```
STUDIO_URL=http://localhost:25003 CDP_INSTANCE=a npm run test:browser
```

Sinon la suite est listée « non lancée », avec la raison ; le script n'élargit jamais
la liste. `-- --check` prouve quand même que chacune se charge.
`test/shared/browser-suites.test.mjs`, dans `npm test`, fait ce contrôle.

## Le test instable, réparé

`test/projects/chat-projects.test.mjs:107`, « chat : a session started in a project
loads its CLAUDE.md, is recorded at init, tags what it made », échouait de temps en
temps quand toute la suite tournait en parallèle. Le chat écrit `project.json` deux
fois sans attendre (la session à son init, ce qu'elle a fait à son résultat), et le
test lisait le fichier 20 ms après le tour : sur une machine chargée, la seconde
écriture venait plus tard. Il attend maintenant les deux messages « projects » par
lesquels chaque écriture se termine. Avant : 8 lancements parallèles du fichier sur
24 échouaient ; après : 48 sur 48 passent, et 3 suites entières en parallèle.

## Le test lent, coupé

`test/preview/check.test.mjs` prenait 26 s, la durée de toute la suite : deux de ses
cas attendaient la fin des minuteries du contrôle. L'animation sans `register()`
tourne maintenant avec `ANIM_CHECK_READY_MS=1500` (`runtime/check.mjs` attend 15 s
par défaut) ; le cas du `build()` async attend les 10 s du runtime dans son propre
fichier, `test/preview/check-slow-build.test.mjs`, à côté des autres.

## Non testé

- **Trois fichiers de code qu'aucun test n'atteint** : `gateway/network.js` (le
  script de la page « Sites autorisés »), `scripts/clean-transcript.mjs`,
  `scripts/dev-forward.mjs`. La liste est tenue par le script :
  [features/README.md](features/README.md#not-tested).
- **Les suites navigateur n'ont pas tourné en 0.2** : le navigateur de test n'ouvre
  pas encore l'adresse du studio (plus haut).
- **Les exemples livrés sont lus, jamais lancés.** `test/examples/examples-shipped.test.mjs`
  cherche dans `template/examples/` un token, un nom ou un chemin de la machine qui
  les a faits ; aucun test ne lance ces 13 animations, ni l'enveloppe
  `sucre-bocaux/assets/sucre-100g.csv.js`.
- **Le bac à sable de l'aperçu, dans `npm test`** : `test/preview/process.test.mjs` saute
  son cas bubblewrap là où bubblewrap n'est pas installé (le conteneur de dev) ; il tourne
  dans l'image de l'app, à la main
  ([la commande](features/token-pin/SECURITY.md#the-previews-process--what-it-reaches-measured)).
- **Les animations 3D** : `runtime/check.mjs` répond « non vérifiable » pour une
  animation WebGL ; seul le dessin sur canvas 2D est vérifié.
- **Le vrai export** : l'encodage (WebCodecs), le multiplexage (mediabunny) et le
  flou sur un vrai canvas ne tournent dans aucun test unitaire ; la file est testée
  avec une doublure de l'encodeur, le vrai seulement par les suites navigateur
  `queue` et `export-look`.
- **Les feuilles de style** : chargées par certains tests d'écran, jamais vérifiées
  pour ce qu'elles donnent à l'œil.
- **Les images** : aucun test ne construit le `Dockerfile` ni ne lance `install.sh` /
  `install.ps1` ; leur texte est comparé aux commandes que la page affiche.
- **Claude lui-même** : aucun test n'envoie un vrai message. Ce qu'un vrai modèle
  fait du guide et des skills se juge à la main.
