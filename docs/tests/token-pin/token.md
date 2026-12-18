> Français : [token.fr.md](token.fr.md)

# `test/token-pin/token.test.mjs`

The server's checks of the token, and the environment Claude Code is started with.
Chapter : [README.md](README.md)

## `test/token-pin/token.test.mjs`

Unit : `findExpiry` and `checkToken` of `server/token.mjs`, `childEnv` of `server/chat.mjs`, with a
fetch double that answers by URL — no network.

### `expiry is found whatever the field name or format`

Without it, Paramètres › Token could show no expiry date, or a wrong one, for a token whose answer
names the date differently.

<details><summary>Checks, data, limits</summary>

- **Checks** — `findExpiry` gives `2027-12-08T00:00:00.000Z` for `expires_at` (ISO text),
  `token.expiresAt` (seconds) and `expiry` (milliseconds) ; `null` for an answer with no date and
  for `expires_in: 3600` (a duration is not a date).
- **Data** — five inline objects.
- **Limits** — only these field names ; seconds against milliseconds is tried at one date ; no real
  answer of the API is used.
</details>

### `checkToken : refused, valid without expiry, unreachable — never echoes the body`

A pasted token must be judged refused, valid or unknown correctly, and the token must never come
back in what the server reports.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/api/oauth/validate` answering 401 gives `state: 'refused'` ; 200 plus the profile
  gives `state: 'valid'`, `expiresAt: null`, `account: 'a@b.c'`,
  `plan: 'claude_max · default_claude_max_20x'`, `validateFields: ['account_uuid', 'scopes']` ; a
  thrown `fetch failed` gives `state: 'unknown'` ; the refused result's JSON does not contain the
  token.
- **Data** — the fake token `sk-ant-oat01-TESTONLY-not-a-real-token-000000000000` ; a fetch double
  that answers by exact URL (unknown URL : 404) ; the 401 body echoes the token on purpose.
- **Limits** — the double ignores method and headers, so what is sent to Anthropic is not seen ;
  « unknown » is reached by a thrown error only, not by a 5xx ; the no-echo check runs on the
  refused result only.
</details>

### `checkToken : a setup-token (inference scope only) is judged by a token count, not by the 403 of /validate`

A token made by `claude setup-token` would otherwise be shown as refused, though Claude Code
accepts it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/validate` answering 403 `permission_error`, then `/v1/messages/count_tokens`
  answering 200 gives `state: 'valid'`, `inferenceOnly: true`, `expiresAt: null` ; count_tokens 401
  gives `state: 'refused'`, `reason: 'HTTP 401'` ; 529 gives `state: 'unknown'` ; none of the three
  results contains the token.
- **Data** — the same fetch double ; the 403 and 401 bodies echo the token.
- **Limits** — the count_tokens request itself (method, body) is not inspected ; 529 is the only
  5xx tried.
</details>

### `the token goes to the child env only, with the scrub, and nothing else leaks in`

The token must reach Claude Code's process and nothing else : not the server's own environment, not
other secrets of the container.

<details><summary>Checks, data, limits</summary>

- **Checks** — `childEnv` gives `CLAUDE_CODE_OAUTH_TOKEN` = the token,
  `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1'`, keeps `HTTPS_PROXY: 'http://gateway:3128'`, drops
  `AWS_SECRET_ACCESS_KEY` ; the source object still holds `'stale'` ; `process.env` has no token.
- **Data** — an inline environment : `PATH`, `HOME`, `HTTPS_PROXY`, `AWS_SECRET_ACCESS_KEY: 'nope'`,
  an old `CLAUDE_CODE_OAUTH_TOKEN: 'stale'`.
- **Limits** — one foreign secret tried ; the scrub is the flag's value, not what Claude Code's
  sub-processes really get.
</details>
