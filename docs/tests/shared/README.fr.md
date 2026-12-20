> English : [README.md](README.md)

# Shared — les tests (`test/shared/`)

Les tests d'aucune fonctionnalité en particulier : les contrôles d'hôte et d'origine du serveur,
ses routes, les promesses de base du relais du chat, le profil seccomp, et les contrôles qui
gardent les docs honnêtes — la carte des fonctionnalités, les pages de fonctionnalité, le
chargement des suites navigateur et ce cahier. Serveurs dans le processus, contrôles de texte et
scripts lancés comme processus enfants.

Le cahier : [README.fr.md](../README.fr.md) (shared n'a pas de page de fonctionnalité)

- [atlas.fr.md](atlas.fr.md) — la page de l'atlas construite par `scripts/atlas.mjs`, dans jsdom, et son serveur, dans le processus — 4 tests
- [browser-suites.fr.md](browser-suites.fr.md) — `test/browser/run.mjs --check` et `env.mjs`, en processus enfant — 3 tests
- [feature-map.fr.md](feature-map.fr.md) — `scripts/feature-map.mjs` sur le vrai arbre et sur des arbres inventés — 4 tests
- [feature-pages.fr.md](feature-pages.fr.md) — `docs/features/<slug>/` face à `PAGE-FORMAT.md`, contrôle de texte — 3 tests
- [release-gate.fr.md](release-gate.fr.md) — `scripts/release-gate.mjs` avec des étapes doublées, et le vrai `docker` interrogé sur une image absente — 8 tests
- [seccomp.fr.md](seccomp.fr.md) — `seccomp.json` face au profil par défaut de Docker, `compose.yaml`, contrôle de texte — 4 tests
- [server-routes.fr.md](server-routes.fr.md) — les emplacements de la page sur le vrai serveur, dans le processus — 1 test
- [server.fr.md](server.fr.md) — règles d'hôte et d'origine, le relais du chat avec un SDK de substitution, le HTTP et le WebSocket du serveur — 6 tests
- [test-book.fr.md](test-book.fr.md) — `scripts/test-book.mjs` sur le vrai cahier et sur des cahiers inventés — 4 tests
