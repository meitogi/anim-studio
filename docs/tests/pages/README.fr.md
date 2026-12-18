> English : [README.md](README.md)

# Pages — les tests (`test/pages/`)

Ces tests gardent une page faite par Claude dans son enclos : son propre dossier pour écrire,
`work/` pour lire, les appels au studio par un pont qui refuse ce qui touche aux règles de Claude.
Les tests serveur lancent les vrais serveurs du studio et de l'aperçu sur un `work/` temporaire ;
les tests d'écran font tourner les scripts de la page dans jsdom.

Page de la fonctionnalité : [pages](../../features/pages/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [page-bridge.fr.md](page-bridge.fr.md) — `test/pages/page-bridge.test.mjs` : `web/page-bridge.js`,
  les appels d'une page au studio, écran dans jsdom (9 tests).
- [page-guard.fr.md](page-guard.fr.md) — `test/pages/page-guard.test.mjs` : ce que le serveur
  refuse à une page, contre le vrai serveur (7 tests).
- [pages.fr.md](pages.fr.md) — `test/pages/pages.test.mjs` : la page servie sur l'adresse de
  l'aperçu, son API de fichiers, `runtime/pages-runtime.js`, contre les vrais serveurs (6 tests).
- [pages-dom.fr.md](pages-dom.fr.md) — `test/pages/pages-dom.test.mjs` : la carte « Page prête » et
  la liste Pages, écran dans jsdom (2 tests).
