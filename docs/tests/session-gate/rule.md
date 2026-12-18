> Français : [rule.fr.md](rule.fr.md)

# `test/session-gate/rule.test.mjs`

The gate's rule on its edges, and the server's mark on a shipped example.
Chapter : [README.md](README.md)

## `test/session-gate/rule.test.mjs`

Unit : `gateReason`, `sleptFr` and the thresholds of `web/gate-rule.js`, `railSessions` of `server/sessions.mjs`, in Node.

### `thresholds : 60 % of the context, 60 min when the cache does not say`

The two numbers every gate decision and every Aide text lean on cannot drift without someone noticing.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GATE_CONTEXT_AT` is `60` ; `CACHE_TTL_DEFAULT` is `60`.
- **Data** — the two exported constants.
- **Limits** — no decision is made here ; the Aide's own « 60 % » text is not compared with the constant.
</details>

### `long : 59 % passes, 60 % gates`

A session filling the context gets the gate exactly at 60 %, never one point early or late.

<details><summary>Checks, data, limits</summary>

- **Checks** — `gateReason` gives `null` at 59 %, `'long'` at 60 % and 97 %, `null` when the percent is `null`.
- **Data** — inline : one session id, a fixed `now` of `10_000_000_000`.
- **Limits** — whole percents only (no 59.9) ; no cache given, so the cold branch never runs here.
</details>

### `cold : a 5-minute cache after 5 min, a 1-hour one after 60, an unknown one after 60`

A sleeping session is gated when its cache has expired, so the person is warned before a reply costs twice as much.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the last reply `m` minutes ago : (4 min, ttl 5) `null`, (5, 5) `'cold'`, (59, 60) `null`, (60, 60) `'cold'` ; ttl `null` : 59 `null`, 60 `'cold'` ; ttl absent : 60 `'cold'` ; no cache time `null` ; `busy: true` at 90 min `null`.
- **Data** — inline, through the file's `at(m, ttl)` and `min(n)` helpers.
- **Limits** — `busy` has one case ; the example reason is not mixed in here.
</details>

### `order : an example first, then cold, then long ; a new session never`

When several reasons hold at once, the gate shows the right one, and a session not started yet is never gated.

<details><summary>Checks, data, limits</summary>

- **Checks** — `example: true` wins at 10 % and at 80 % with a 300-minute-old cache ; 80 % with that old cache gives `'cold'` ; 80 % with a 1-minute-old cache gives `'long'` ; `id: null` with `example: true` gives `null` ; `gateReason(null)` gives `null`.
- **Data** — inline values.
- **Limits** — `id: null` is tried with `example` only ; `busy` is never combined with an example.
</details>

### `sleptFr : minutes up to 2 h, then hours, then days`

The gate's « dort depuis … » reads naturally in French at every scale.

<details><summary>Checks, data, limits</summary>

- **Checks** — 72 min `'72 min'`, 119 min `'119 min'`, 120 min `'2 h'`, 47 h 59 `'47 h'`, 48 h `'2 j'`, -5 ms `'0 min'`.
- **Data** — inline millisecond values.
- **Limits** — days are tried at exactly 48 h only.
</details>

### `` railSessions : a shipped example (delivered) is marked `example`, the others not ``

The page can only show the « Refaire cet exemple » gate if the server says which sessions came with the studio.

<details><summary>Checks, data, limits</summary>

- **Checks** — `[id, example, lastModified]` of the rail is `[[mine, false, 2000], [shipped, true, 1000]]`, newest first.
- **Data** — two sessions (`Exemple`, `À moi`) and a `delivered` record holding `sessions/<shipped id>` and `animations/exemple`.
- **Limits** — one shipped example ; nothing shows the `animations/` entry is ignored for the mark.
</details>
