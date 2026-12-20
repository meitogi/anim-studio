> English : [README.md](README.md)

# Session gate — les tests (`test/session-gate/`)

Ces tests protègent ce qui dit à la personne à quel point une session est pleine — les pastilles,
l'avertissement rouge, l'encart qui remplace la zone de saisie — et les brouillons que garde
chaque session. La règle est testée dans Node, la lecture des limites par le chat avec une
doublure du SDK, la page dans jsdom via `test/session-gate/page.mjs`.

Page de la fonctionnalité : [session-gate](../../features/session-gate/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [rule.fr.md](rule.fr.md) — `rule.test.mjs`, unitaire : quand l'encart se ferme (cache froid, conversation longue, exemple) et les mots du temps écoulé — 6 tests.
- [aide.fr.md](aide.fr.md) — `aide.test.mjs`, écran dans jsdom : les sections de l'Aide qu'ouvrent les pastilles — 2 tests.
- [drafts.fr.md](drafts.fr.md) — `drafts.test.mjs`, écran dans jsdom : un brouillon par session, gardé au rechargement — 7 tests.
- [gate-page.fr.md](gate-page.fr.md) — `gate-page.test.mjs`, écran dans jsdom : l'encart, ses sorties et leur coût, le brouillon qui suit — 9 tests.
- [recap.fr.md](recap.fr.md) — `recap.test.mjs`, unitaire et chat : le récap du studio d'après une transcription témoin, la nouvelle session qu'il ouvre, aucun appel à Claude — 4 tests.
- [limits.fr.md](limits.fr.md) — `limits.test.mjs`, unitaire et chat : les fenêtres 5 h et semaine, la durée du cache — 6 tests.
- [activity-page.fr.md](activity-page.fr.md) — `activity-page.test.mjs`, écran dans jsdom : les pastilles, l'avertissement, Activité, « Reprendre » — 11 tests.
