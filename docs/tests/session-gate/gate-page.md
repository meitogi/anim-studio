> Français : [gate-page.fr.md](gate-page.fr.md)

# `test/session-gate/gate-page.test.mjs`

The gate in place of the prompt box when a session is cold, long or a shipped example ; its two ways out ; the chips.
Chapter : [README.md](README.md)

## `test/session-gate/gate-page.test.mjs`

Screen in jsdom : the page of `test/session-gate/page.mjs` (real `index.html` with `app.js`, `activity.js`, `drafts.js`, `gate.js`, the WebSocket faked and what the page sends recorded).

### `cold : the gate replaces the box past the cache lifetime ; Joindre, drop and Envoyer off ; the 80 % band stays`

Nothing can be typed, attached or dropped into a session whose cache expired until the person picks a way out.

<details><summary>Checks, data, limits</summary>

- **Checks** — cache 59 min old (ttl 60) : box, Joindre and Envoyer open ; 72 min : reason `'cold'`, all three off, text « Cette session dort depuis 72 min. Continuer ici fait tout relire à Claude : environ 2× plus cher. », buttons « Nouvelle session avec un résumé » (`primary gate-go`) and « Continuer ici quand même » ; `#composer` has `gated`, Joindre `aria-disabled="true"`, the gate sits just before `#prompt` ; a drop on `#messages` is prevented and never reaches the chat's listener ; at 85 % the red band shows and the reason stays `'cold'` ; « Continuer ici » opens the box with focus on `#prompt` ; a fresh 5-minute cache gives `'long'`, then 6 min old `'cold'`.
- **Data** — `cache` and `context` messages, times relative to `Date.now()`.
- **Limits** — `files.js` is not loaded, so the drop is checked against the chat's listener only ; Envoyer is read on `#send` only.
</details>

### `cold without a reply seen : the rail’s last message time ; a new session is never gated`

A session reopened days later is gated even before any reply has told the page about its cache.

<details><summary>Checks, data, limits</summary>

- **Checks** — a rail entry last modified 61 × 24 minutes ago gives `'cold'` and « dort depuis 24 h. » ; after a new session the box is open.
- **Data** — `rail([{ id: A, title: 'Vieille', lastModified: now - 1464 min, example: false }])`, no `cache` message.
- **Limits** — the cold reason comes from `lastModified` alone ; one check for the new session.
</details>

### `long : 59 % open, 60 % gated, its own words`

A conversation that fills the context is stopped with words that say why, before Claude starts forgetting its beginning.

<details><summary>Checks, data, limits</summary>

- **Checks** — 59 % (118 000 / 200 000) open ; 60 % gated `'long'`, text « Cette conversation remplit 60 % du contexte. Plus elle est longue, plus Claude oublie le début. Une nouvelle session repart légère, avec un résumé. » ; the red band hidden at 60 %.
- **Data** — two `context` messages.
- **Limits** — no cache message, so cold and long are not combined ; the 80 % band is not tried here.
</details>

### `« Nouvelle session avec un résumé » : the handoff, the draft follows into the new box unsent, Copier copies it`

The way out of a long session carries the person's unsent text into the new session, and never sends it by itself.

<details><summary>Checks, data, limits</summary>

- **Checks** — at 65 % the draft shows cut as « « Ajoute un rebond sur le titre et un léger flou de mouvement… » » with the full text as `title` ; the button reads « Nouvelle session avec un résumé (ton brouillon suit) » ; « Copier » copies the full text and turns to « Copié » ; the click sends exactly `[{type:'handoff'}]`, the button « Claude écrit » is disabled ; after the summary turn and the new session the box holds the full text, caret at the end, focused, and no `send` went out ; once the new session is B, B's draft is the text and A's is `''`.
- **Data** — a typed French draft ; `context` 130 000 / 200 000 ; `navigator.clipboard.writeText` replaced by a recorder.
- **Limits** — the summary turn is played by hand-sent messages, not by Claude ; the clipboard is a stub.
</details>

### `a failed summary : the gate comes back, the draft stays where it was`

When Claude cannot write the summary, the person can try again and the draft is not lost.

<details><summary>Checks, data, limits</summary>

- **Checks** — after the click and an `error` (« Le résumé pour la nouvelle session n'a pas pu être écrit. »), « Nouvelle session » is enabled again ; a new session opens empty and A's draft is still « Change la couleur ».
- **Data** — inline text, context at 65 %.
- **Limits** — the gate's visibility after the error is not asserted, only the button ; the error's text on screen is not read.
</details>

### `example : « Refaire cet exemple » opens a new session with its first prompt as is, unsent ; the example untouched`

A shipped example is replayed in a fresh session instead of being changed, with its prompt ready to edit.

<details><summary>Checks, data, limits</summary>

- **Checks** — a 3-message history and a rail entry `example: true` give `'example'`, text « C’est un exemple livré avec le studio. Pour essayer, refais-le dans une nouvelle session : le prompt sera prêt, tu pourras le modifier. », buttons « Refaire cet exemple » / « Continuer ici quand même » ; the first sends exactly `[{type:'new'}]` ; the new box holds « Fais une ouverture typographique pour « Le sel », 9:16. », focused, nothing sent, A's draft `''` ; reopening A gates again ; « Continuer ici » opens it.
- **Data** — `show(A, [3 history messages])`, `rail([{ id: A, example: true, … }])`.
- **Limits** — no case where the history has no user message ; the example flag comes from the rail only.
</details>

### `chips : hover is a short detail, a click opens the Aide at the chip’s section`

Each chip says a little on hover and leads to the full explanation on click.

<details><summary>Checks, data, limits</summary>

- **Checks** — clicks on `#context-gauge`, `#limit-5h`, `#cache-chip` send `anim:help` with `usage#context`, `usage#limits`, `usage#cache` ; each tooltip has at most 4 lines and ends with « Clic : l’explication complète. » ; `aria-haspopup` is `dialog`.
- **Data** — `context` at 1 %, `limits` with a 5-hour window at 10 %, `cache` 3 min old.
- **Limits** — the tooltip is read as text, no hover is shown ; `#limit-week` is not clicked.
</details>
