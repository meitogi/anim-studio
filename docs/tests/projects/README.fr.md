> English : [README.md](README.md)

# Projects — les tests (`test/projects/`)

Ces tests protègent le rail des sessions et les projets : les sessions groupées et ordonnées, le
`CLAUDE.md` propre à un projet donné à Claude, les suppressions qui demandent d'abord et ne
perdent jamais un autre fichier. Le serveur tourne dans le processus du test en HTTP sur un
`work/` temporaire, la page dans jsdom avec un `fetch` en mémoire.

Page de la fonctionnalité : [projects](../../features/projects/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [chat-projects.fr.md](chat-projects.fr.md) — `chat-projects.test.mjs`, chat dans le processus : une session lancée dans son projet — 3 tests.
- [projects-dom.fr.md](projects-dom.fr.md) — `projects-dom.test.mjs`, écran dans jsdom : rail, déplacement, bandeau, éditeur, filtres, suppressions — 17 tests.
- [projects.fr.md](projects.fr.md) — `projects.test.mjs`, serveur dans le processus : les fichiers sur disque, déplacements, étiquettes, refus de suppression — 8 tests.
- [rail-order.fr.md](rail-order.fr.md) — `rail-order.test.mjs`, unitaire sur fichiers : l'ordre du rail — 2 tests.
- [rail.fr.md](rail.fr.md) — `rail.test.mjs`, écran dans jsdom : lettres, marques d'activité, mouvement — 5 tests.
- [sessions.fr.md](sessions.fr.md) — `sessions.test.mjs`, serveur dans le processus : supprimer des sessions sans risque — 11 tests.
