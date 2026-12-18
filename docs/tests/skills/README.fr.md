> English : [README.md](README.md)

# Skills — les tests (`test/skills/`)

Ces tests gardent vos skills à vous : les fichiers de `work/.claude/skills/` ne sont jamais écrasés
par une mise à jour, la version plus récente attend à côté, et l'onglet Skills la compare, la prend
ou l'ignore. Des tests unitaires font tourner la copie de démarrage sur des dossiers temporaires ; un
fichier lance l'API des skills sur un port ; l'onglet tourne dans jsdom.

Page de la fonctionnalité : [skills](../../features/skills/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [api.fr.md](api.fr.md) — `test/skills/api.test.mjs` : l'API de l'onglet Skills sur un vrai
  `work/` et un vrai modèle, serveur dans le processus (7 tests).
- [bootstrap-work.fr.md](bootstrap-work.fr.md) — `test/skills/bootstrap-work.test.mjs` : la copie de
  démarrage de `template/` dans `work/`, et le dossier et la config de Claude, unitaire (8 tests).
- [bootstrap.fr.md](bootstrap.fr.md) — `test/skills/bootstrap.test.mjs` : les versions d'un skill
  au démarrage, unitaire (3 tests).
- [diff.fr.md](diff.fr.md) — `test/skills/diff.test.mjs` : le diff ligne à ligne de « Comparer »,
  unitaire (3 tests).
- [tab-dom.fr.md](tab-dom.fr.md) — `test/skills/tab-dom.test.mjs` : l'onglet Skills, écran dans
  jsdom (4 tests).

`test/skills/measure-reload.mjs` est une mesure, pas un test : lancé à la main, il dit au bout de
combien de temps Claude Code voit un skill modifié (voir [les données de test](../README.fr.md#les-données-de-test)).
