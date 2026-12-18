> Français : [drafts.fr.md](drafts.fr.md)

# `test/session-gate/drafts.test.mjs`

Every session keeps what was typed in its prompt box : per session, across a reload, cleared on send.
Chapter : [README.md](README.md)

## `test/session-gate/drafts.test.mjs`

Screen in jsdom : the page of `test/session-gate/page.mjs` (real `index.html`, `app.js`, `drafts.js`, `gate.js`…, the WebSocket faked) ; drafts live in `localStorage`.

### `each session keeps its own draft ; a new session opens empty`

Switching sessions never loses or mixes up what the person was typing.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Pour A » typed in A, B shows `''` ; « Pour B » typed in B, A shows « Pour A » again ; a new session shows `''` ; B shows « Pour B » ; the stored drafts are keyed `[A, B]`, A's `text` is « Pour A » and its `at` a number.
- **Data** — the helper's ids A and B ; typing is an `input` event on `#prompt`.
- **Limits** — jsdom's `localStorage` ; the new session is a hand-sent server message.
</details>

### `a reload brings the shown session’s draft back`

Reloading the page, or a crash of the tab, does not throw away a half-written message.

<details><summary>Checks, data, limits</summary>

- **Checks** — a second page, started with the stored `anim-studio.drafts`, shows « Commencé avant de recharger » once A's `state` arrives.
- **Data** — the first page's stored value copied into `page({ stored })`.
- **Limits** — the reload is a second jsdom window, not a real reload ; no `history` message comes before the `state`.
</details>

### `sent : the draft is gone ; a message the cap refuses stays one`

A sent message does not come back as a draft, and one refused because three sessions already run is not lost.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Envoie-moi » is sent and A's draft is `''` ; with three sessions running, « Retiens-moi » stays in the box and in A's draft.
- **Data** — a `status` message with B, `c`, `d` running.
- **Limits** — nothing asserts that the second message was not sent ; the refusal's text is not read.
</details>

### `text typed in a new session stays when it gets its id or opens another one`

Typing before the server has named the new session must not lose the text when the name arrives.

<details><summary>Checks, data, limits</summary>

- **Checks** — after a new session and « Pas encore envoyé », a `state` naming A keeps the box and A's draft on that text.
- **Data** — inline text.
- **Limits** — only « gets its id » is tried ; « opens another one » is the case of a later test.
</details>

### `at most 50 drafts : the oldest goes`

The drafts cannot fill the browser's storage forever : past 50, the oldest is dropped.

<details><summary>Checks, data, limits</summary>

- **Checks** — with 50 stored drafts `s0`…`s49`, typing « Le 51e » in A leaves 50 drafts, `s0` gone, A's text « Le 51e ».
- **Data** — 50 made-up drafts (`text` `t<i>`, `at` `1000 + i`).
- **Limits** — only `s0` is checked gone, not which 49 stay ; the first `page()` of the test is unused.
</details>

### `text typed in a new session, then a session with a draft opened : both kept, the draft first`

Opening a session that already has a draft does not erase what was just typed in the new one.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Pour B » in B, « Pas envoyé » in a new session, then B : the box holds `'Pour B\nPas envoyé'`.
- **Data** — inline text.
- **Limits** — one combination ; B with an empty draft is not tried.
</details>

### `a plan’s « Créer cette animation » (anim:prompt) leaves the session’s draft alone`

Starting an animation from a plan card does not overwrite the draft of the session the person was in.

<details><summary>Checks, data, limits</summary>

- **Checks** — `anim:prompt` with « Crée la séquence 2 » sends `[{type:'new'}, {type:'send', text:'Crée la séquence 2'}]` ; A's draft is still « Mon brouillon ».
- **Data** — a `CustomEvent` sent on the document, no plan card on the page.
- **Limits** — the box's content after the new session is not read.
</details>
