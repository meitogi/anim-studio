> English : [README.md](README.md)

# Chat — les tests (`test/chat/`)

Ces tests protègent la conversation avec Claude : le relais du serveur entre onglets et sessions,
la réponse telle qu'elle s'affiche, les cartes de résultat, les citations « @ ». Des unitaires en
Node (une doublure scriptée du SDK Agent) et des écrans dans jsdom sur le vrai `index.html`.
Données partagées : `test/fixtures/markdown-sample.md`, `test/tabs-dom.mjs`.

Page de la fonctionnalité : [chat](../../features/chat/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [chat-activity](chat-activity.fr.md) — unitaire, `server/chat.mjs` avec un SDK scripté : la jauge de contexte, la compaction, « Nouvelle session », les lignes d'Activité — 9 tests
- [chat-background](chat-background.fr.md) — unitaire, `server/chat.mjs` avec une doublure qui diffuse : plusieurs sessions à la fois, le plafond, Arrêter, déplacer, supprimer, changer de token — 9 tests
- [markdown-dom](markdown-dom.fr.md) — écran dans jsdom : une réponse rendue en Markdown, les icônes de copie, « Session reprise », la ligne de travail — 8 tests
- [mention](mention.fr.md) — écran dans jsdom : citer un fichier en le glissant ou par « Ajouter au prompt », la demande des Réglages — 3 tests
- [mentions](mentions.fr.md) — écran dans jsdom et fonctions pures : la liste « @ », les pastilles, les deux racines de Fichiers — 17 tests
- [messages](messages.fr.md) — unitaire, `web/messages.js` : les cartes de résultat et l'analyseur Markdown — 12 tests
- [messages-pages](messages-pages.fr.md) — unitaire, `web/messages.js` : la carte « Page prête » — 2 tests
