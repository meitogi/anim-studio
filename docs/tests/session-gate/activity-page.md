> Français : [activity-page.fr.md](activity-page.fr.md)

# `test/session-gate/activity-page.test.mjs`

The chips under the prompt box (context, limits, cache), the red warning, and the Activité strip.
Chapter : [README.md](README.md)

## `test/session-gate/activity-page.test.mjs`

Screen in jsdom : `index.html` with `gate-rule.js`, `activity.js`, `copy.js`, `app.js` and `drafts.js` ; `confirmBox` replaced by a stand-in, the WebSocket faked.

### `gauge : a discreet percentage, red with a warning that cannot be closed from 80 %`

The person sees how full the conversation is, and from 80 % a warning that cannot be dismissed tells them to stop.

<details><summary>Checks, data, limits</summary>

- **Checks** — `WARN_AT` is 80 ; hidden before a reading ; at 42 % : « 42 % », aria-label « Contexte : 42 %. Mémoire de la conversation… », the ring's `stroke-dasharray` computed from 42 %, the click sends `usage#context`, tooltip « Mémoire de la conversation : 84 000 tokens sur 200 000. » + the 60 % / 80 % line + « Clic : l’explication complète. » ; at 80 % : `danger`, the warning « Conversation trop longue : arrête-toi ici » with « Nouvelle session » (`primary`) and « Résumer maintenant », just above `#composer` ; after `compacted` and 3 % the warning goes and « Conversation résumée pour continuer. » is the last message ; `reset` hides the gauge.
- **Data** — `context` messages at 42, 80 and 3 % ; a `compacted` message 160 000 → 3 000.
- **Limits** — the ring is a string, never drawn ; the threshold is tried at exactly 80.
</details>

### `warning actions : confirmed, then sent ; refused while Claude answers`

The warning's two buttons ask before acting, and cannot be used while Claude is still answering.

<details><summary>Checks, data, limits</summary>

- **Checks** — at 85 % `#handoff` asks « Passer à une nouvelle session ? » (OK « Nouvelle session ») and sends `[{type:'handoff'}]`, the last message reads « Claude prépare le passage à une nouvelle session… » ; `#compact-now` asks with OK « Résumer » and sends `[{type:'compact'}]` ; with `busy: true` both buttons are disabled.
- **Data** — a `confirmBox` stand-in recording `{ title, ok }` and answering yes.
- **Limits** — the real `confirm.js` is not loaded ; no click is tried while busy, only the disabled flag.
</details>

### `warning actions : nothing is sent when the confirmation is cancelled`

Cancelling the question really cancels : no new session, no summary.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the confirmation answering no, clicking both buttons sends no `handoff` and no `compact`.
- **Data** — `page({ confirm: false })`.
- **Limits** — the buttons' state after a cancel is not read.
</details>

### `Activité : a one-line count, the list on click, ended rows fade after the turn`

The person can see what Claude's sub-agents and background tasks are doing without the list taking the screen.

<details><summary>Checks, data, limits</summary>

- **Checks** — hidden with no rows ; four rows give « 2 agents en cours · 1 tâche » ; a click opens the list (`aria-expanded` `true`) with rows `['Cherche les polices', 'en cours', 'Agent · general-purpose', 'Grep · font-family']`… and « terminé » for the done one, times « 1 min 05 » and « 1 min 00 » ; after the turn's `result` only the ended row fades ; then « Activité : 2 terminées », a failed row « échoué » ; a new user message and an empty `activity` hide all.
- **Data** — the file's `row()` helper ; started 65 s ago, ended 5 s ago.
- **Limits** — the times hang on `Date.now()` with fixed offsets ; the fade follows the `result` message, not a timer.
</details>

### `Activité : Escape and × close the list`

The open list can always be closed, by keyboard or by its ×.

<details><summary>Checks, data, limits</summary>

- **Checks** — Escape on the document hides `#activity-list` ; reopened, `#activity-close` hides it again.
- **Data** — one running row.
- **Limits** — `aria-expanded` is not read after closing.
</details>

### `limits : nothing until a window is known, then only the windows known`

The limit chips never show a fake 0 % : each appears only once its window is known, with when it resets.

<details><summary>Checks, data, limits</summary>

- **Checks** — both hidden at first and after a `limits` message with no window ; 5 h at 34 % : « 34 % », an icon, aria-label « 5 h : 34 %. Les limites de ton abonnement Claude… », tooltip « 5 heures glissantes : 34 % utilisés, se réinitialise demain à 15 h 20. » and « Ces valeurs se mettent à jour après chaque réponse de Claude. » ; from `usage` : the week chip « 12 % », « 7 jours : 12 % utilisés, se réinitialise <weekday> à 9 h. », the Opus line, no « après chaque réponse » ; after `reset` the 5 h chip stays ; a past reset time hides it.
- **Data** — the file's `at(days, h, m)` (local time) and `win(percent, resetsAt)` helpers ; the weekday from `toLocaleDateString('fr-FR')`.
- **Limits** — the page's clock is pinned just after midnight (`w.Date.now`), so a window set for today 23:59 is always still ahead, whatever the real time ; only this page's clock is pinned, the test's own `at()` reads the real date.
</details>

### `limits : orange from 80 %, red when the window is rejected`

A limit getting close turns orange, and red once reached, so the person knows before Claude stops answering.

<details><summary>Checks, data, limits</summary>

- **Checks** — 79 % no class ; 80 % `warn` ; 100 % `rejected` `danger` with « 5 heures glissantes : 100 % utilisés (limite atteinte), se réinitialise demain à 10 h. » ; 95 % `allowed_warning` `warn`.
- **Data** — four `win()` values.
- **Limits** — no `rejected` window under 100 %.
</details>

### `cache : hidden before the first reply, minutes since it, red past its lifetime, reset on new session`

The cache clock tells how long since Claude's last reply, and turns red when continuing would cost more.

<details><summary>Checks, data, limits</summary>

- **Checks** — hidden first ; 12 min 5 s after, ttl 60 : « 12 min », aria-label exactly « Cache : 12 min. Dernière réponse de Claude il y a 12 min ; le cache dure 60 min. » + « Clic : l’explication complète. », no `danger`, `#cache-resume` hidden ; 61 min, ttl unknown : `danger`, « expiré », « (Durée du cache non indiquée par les réponses : 60 min supposées.) », `#cache-resume` shown ; 6 min with ttl 5 : `danger` ; `reset` or an empty `history` hides the chip.
- **Data** — `cache` messages, fixed and `Date.now()`-relative times.
- **Limits** — the resume button's click is the next tests' case.
</details>

### `« Reprendre en nouvelle session » : a new session, the composer pre-filled with the last card, not sent`

After a cold cache, the person restarts cheaply in a new session that already names what they were working on.

<details><summary>Checks, data, limits</summary>

- **Checks** — cache 70 min old : the button « Reprendre en nouvelle session » shows ; its click sends exactly `[{type:'new'}]` ; after `reset` the box holds « Reprends : Nitrites — titre (animations/nitrites-s01-titre/) » and a line break, caret after it at the end, focused.
- **Data** — a plan card and an animation card added to `#messages` by the file's `card()` helper.
- **Limits** — « not sent » is read on what the page sent, right after the click, before `reset` only.
</details>

### `« Reprendre en nouvelle session » : a plan card, else the session title`

With no animation card, the resumed prompt still names the plan, or at least the session.

<details><summary>Checks, data, limits</summary>

- **Checks** — a plan card only gives « Reprends : Plan nitrites (videos/nitrites/PLAN.md) » + line break ; no card and a current session titled « Nitrites, la vidéo » gives « Reprends : Nitrites, la vidéo » + line break.
- **Data** — `card()` ; a hand-written current item in `#session-list`.
- **Limits** — no card and no current session is not tried.
</details>

### `bubbles : hung from the action row, never wider than it (no overflow at 400 px)`

The chips' tooltips stay inside a narrow window instead of spilling off the screen.

<details><summary>Checks, data, limits</summary>

- **Checks** — in `web/activity.css` : `#composer .composer-actions` has `position: relative`, `.usage-chip` has no `position`, the hover bubble has `right: 0;`, `width: min(20rem, 100%);` and `box-sizing: border-box` ; the four chips sit in `.composer-actions` with class `usage-chip`.
- **Data** — the CSS file's text.
- **Limits** — text matching only : no layout, no 400 px window is rendered ; a later rule overriding these passes.
</details>
