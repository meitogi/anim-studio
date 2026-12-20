> Français : [aide.fr.md](aide.fr.md)

# `test/session-gate/aide.test.mjs`

One Aide section per chip, and the event that opens the Aide at one of them.
Chapter : [README.md](README.md)

## `test/session-gate/aide.test.mjs`

Screen in jsdom : `USAGE_HELP` imported from `web/usage-help.js`, then `index.html` with `shortcuts.js`, `settings.js`, `gate-rule.js`, `usage-help.js` and `help.js`.

### `sections : context, limits, cache, then the gate ; the thresholds from the rule`

A click on a chip lands on an explanation that exists and says what the gate really does.

<details><summary>Checks, data, limits</summary>

- **Checks** — the section ids are `['context', 'limits', 'cache', 'gate']` ; the text holds « À 60 % : un encart remplace la zone de saisie », « « Refaire cet exemple » ouvre une nouvelle session avec le premier message de l’exemple » , « bouton Copier » and « le texte est écrit dans la zone de saisie de la nouvelle session, sans être envoyé ».
- **Data** — the `USAGE_HELP` constant.
- **Limits** — regular expressions on the serialised text, nothing rendered ; « 60 % » is literal text, not read from `GATE_CONTEXT_AT`.
</details>

### `anim:help « usage#cache » : the tab shown, scrolled to its section`

The chips' « Clic : l’explication complète » opens the Aide on the right tab and brings the right section into view.

<details><summary>Checks, data, limits</summary>

- **Checks** — `#help-usage` holds four sections with their titles (« Le contexte (l’anneau) », « Les limites 5 h et semaine (le sablier, le calendrier) », « Le cache (l’horloge) », « L’encart à la place de la saisie ») ; after `anim:help` with `usage#cache`, `#help` is open, the selected tab reads « Contexte, limites, cache », the section is shown and `scrollIntoView` ran on `help-cache`.
- **Data** — `index.html` in jsdom, `fetch` that never answers, `scrollIntoView` replaced by a recorder.
- **Limits** — no layout, the scroll is only recorded ; only the `cache` anchor is routed, not `usage#gate` or the others.
</details>
