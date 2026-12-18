> English : [README.md](README.md)

# Aperçu — les tests (`test/preview/`)

Ces tests gardent Aperçu fiable : la vérification que Claude lance avant « Animation prête », les Réglages et leur enregistrement, les boutons de pas et « Aller à », un cadre par onglet, et le serveur d'aperçu qui ne doit jamais exécuter de code de `/work` dans le processus du token. Le runtime tourne en processus fils, les écrans dans jsdom, les routes sur de vrais serveurs locaux.

Page de la fonctionnalité : [preview](../../features/preview/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [check-slow-build](check-slow-build.fr.md) — Processus fils : `runtime/check.mjs` sur la recette du guide rendue asynchrone, par `test/preview/check-run.mjs` ; environ 10 s, seule dans son fichier · 1 test
- [check](check.fr.md) — Processus fils : `runtime/check.mjs` avec le vrai gsap, sur la recette du guide et ses variantes, par `test/preview/check-run.mjs` (un dossier temporaire dans le dépôt) · 4 tests
- [params-api](params-api.fr.md) — Serveur dans le processus : le vrai serveur de la page sur un port libre, `PUT /api/animations/<nom>/params` en HTTP sur un `work/` temporaire ; le serveur d'aperçu pour la lecture · 3 tests
- [params-dom](params-dom.fr.md) — Écran dans jsdom : le vrai `index.html` avec `web/params.js` (et `web/preview.js` pour le dernier test) ; `post`, `state` et `fetch` simulés ; sept définitions, six types, et des valeurs enregistrées · 7 tests
- [params-runtime](params-runtime.fr.md) — Unitaire : `runtime/anim-runtime.js` (`describeParams`, `mergeValues`, `applyValues`, `handleMessage`, `describe`, `serialRebuild`), avec une timeline façon GSAP qui enregistre ses appels · 12 tests
- [process](process.fr.md) — Serveur dans le processus et processus fils : le vrai processus d'aperçu avec un paquet piège dans `work/node_modules`, avec et sans bubblewrap, et les arguments du bac à sable · 6 tests
- [postcss-config](postcss-config.fr.md) — Serveur dans le processus : le serveur d'aperçu lancé sur un `work/` temporaire qui contient un `postcss.config.mjs` · 1 test
- [preview-goto](preview-goto.fr.md) — Écran dans jsdom : le vrai `index.html` avec `web/preview.js` (et `web/shortcuts.js`, `web/settings.js` et les onglets par `test/tabs-dom.mjs` pour le dernier test) ; chaque `anim:seek` vers le cadre reçoit sa réponse après 1 ms · 5 tests
- [preview-tabs](preview-tabs.fr.md) — Écran dans jsdom : le vrai `index.html` avec `web/preview.js` et `web/params.js` ; évènements d'onglet envoyés par le test, `postMessage` des cadres enregistré et seeks répondus · 4 tests
