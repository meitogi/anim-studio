> English : [README.md](README.md)

# Les suites navigateur (`test/browser/`)

Un vrai Chromium, le navigateur de l'agent, pilote le studio qui tourne : ce que jsdom ne voit
pas — la mise en page, les couleurs, le cadre de l'aperçu, le vrai encodage.
`npm run test:browser`, jamais dans `npm test` ; les suites modifient `work/` (une pile jetable).
L'adresse du studio est `STUDIO_URL` ; sur le pool du navigateur de l'agent,
`STUDIO_URL=http://localhost:25003`.

Le cahier : [README.fr.md](../README.fr.md) · Comment les lancer : [TESTING.fr.md](../../TESTING.fr.md#les-suites-navigateur)

## Les pages

- [Les écrans](screens.fr.md) — `header`, `layout`, `views`, `tabs`, `urls`, `contrast`,
  `polish2`, `walk-fixes` : l'en-tête, les panneaux, les onglets, les adresses, le contraste et
  l'alignement.
- [Chat et sessions](chat-and-sessions.fr.md) — `activity-page`, `background`, `delete-sessions`,
  `mentions`, `projects`, `folders`, `page-jsdom`, `core-page` : le chat, le rail, les projets,
  les fichiers de Claude, le badge du token.
- [Galerie et aperçu](gallery-and-preview.fr.md) — `gallery`, `gallery-scale`, `fix-gsap`,
  `hover-flash`, `goto`, `params`, `showcase`, `fresh-examples` : les cartes, Aperçu, les
  Réglages, les animations livrées.
- [Export, pages et parcours](export-pages-walks.fr.md) — `export-look`, `queue`, `toast`,
  `showcase-export`, `pages-page`, `page-launch`, `release-walk`, `walk` : les vidéos faites dans
  le navigateur, les pages de plan, les parcours de version.

Le lanceur, les chemins et le générateur (`test/browser/run.mjs`, `env.mjs`, `gen-animations.mjs`)
sont décrits avec les données de test, dans [l'index du cahier](../README.fr.md#les-données-de-test).
