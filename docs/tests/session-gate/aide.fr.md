> English : [aide.md](aide.md)

# `test/session-gate/aide.test.mjs`

Une section de l'Aide par pastille, et l'événement qui ouvre l'Aide sur l'une d'elles.
Chapitre : [README.fr.md](README.fr.md)

## `test/session-gate/aide.test.mjs`

Écran dans jsdom : `USAGE_HELP` importé de `web/usage-help.js`, puis `index.html` avec `shortcuts.js`, `settings.js`, `gate-rule.js`, `usage-help.js` et `help.js`.

### `sections : context, limits, cache, then the gate ; the thresholds from the rule`

Un clic sur une pastille mène à une explication qui existe et qui dit ce que fait vraiment l'encart.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — les sections sont `['context', 'limits', 'cache', 'gate']` ; le texte contient « À 60 % : un encart remplace la zone de saisie », « « Refaire cet exemple » ouvre une nouvelle session avec le premier message de l’exemple » , « bouton Copier » et « le texte est écrit dans la zone de saisie de la nouvelle session, sans être envoyé ».
- **Données** — la constante `USAGE_HELP`.
- **Limites** — expressions régulières sur le texte sérialisé, rien n'est affiché ; « 60 % » est du texte, pas lu depuis `GATE_CONTEXT_AT`.
</details>

### `anim:help « usage#cache » : the tab shown, scrolled to its section`

Le « Clic : l’explication complète » des pastilles ouvre l'Aide sur le bon onglet et amène la bonne section à l'écran.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `#help-usage` contient quatre sections avec leurs titres (« Le contexte (l’anneau) », « Les limites 5 h et semaine (le sablier, le calendrier) », « Le cache (l’horloge) », « L’encart à la place de la saisie ») ; après `anim:help` avec `usage#cache`, `#help` est ouvert, l'onglet choisi s'appelle « Contexte, limites, cache », la section est visible et `scrollIntoView` a tourné sur `help-cache`.
- **Données** — `index.html` dans jsdom, un `fetch` qui ne répond jamais, `scrollIntoView` remplacé par un enregistreur.
- **Limites** — pas de mise en page, le défilement est seulement enregistré ; seule l'ancre `cache` est essayée, pas `usage#gate` ni les autres.
</details>
