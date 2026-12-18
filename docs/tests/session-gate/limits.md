> Français : [limits.fr.md](limits.fr.md)

# `test/session-gate/limits.test.mjs`

The account's 5-hour and weekly windows and the cache clock, read from what the Agent SDK reports.
Chapter : [README.md](README.md)

## `test/session-gate/limits.test.mjs`

Unit for the first three (`windowsFromEvent`, `windowsFromUsage` of `server/chat.mjs`), then the chat itself (`createChat` with a scripted stand-in for the SDK's query, no HTTP).

### `rate_limit_event : every window the CLI read from the headers`

The 5 h and week chips show the numbers Claude Code really received, in the shape it really sends them.

<details><summary>Checks, data, limits</summary>

- **Checks** — the recorded event gives `{ five_hour: { percent: 37, resetsAt: 1796742907000, status: 'allowed' }, seven_day: { percent: 12, resetsAt: 1797077707000, status: 'allowed' } }`.
- **Data** — `MEASURED`, a `rate_limit_event` recorded from the bundled CLI 2.1.337 against a mock API (its `unifiedWindows` field, not in the SDK's types).
- **Limits** — one recorded event ; a newer CLI could change the field without this test knowing.
</details>

### `rate_limit_event : only the declared fields name one window ; overage is not a window`

An event with only the declared fields still fills the right chip, and an overage notice never invents a window.

<details><summary>Checks, data, limits</summary>

- **Checks** — `seven_day`, `rejected`, utilization 1 gives `{ seven_day: { percent: 100, resetsAt: 1797077707000, status: 'rejected' } }` ; `overage` gives `{}` ; `five_hour` with no utilization gives `{}`.
- **Data** — inline events.
- **Limits** — other `rateLimitType` values are not tried.
</details>

### `usage_EXPERIMENTAL : the windows when available, null without the profile scope`

The second source of the limits, the usage endpoint, is read when the account allows it and ignored when it does not.

<details><summary>Checks, data, limits</summary>

- **Checks** — `rate_limits_available: false` gives `null` ; a `max` account with 41 % and 100 % gives `five_hour { percent: 41, status: 'allowed' }` and `seven_day { percent: 100, status: 'rejected' }`, the reset times parsed from ISO.
- **Data** — inline usage objects.
- **Limits** — `utilization_precise` (99.8) is ignored ; `rejected` comes only from 100 % ; a non-null `seven_day_sonnet` is not tried.
</details>

### `limits : sent from the stream, kept across sessions, sent to a tab that opens late`

The limits are account-wide : a new session or a tab opened later shows them at once.

<details><summary>Checks, data, limits</summary>

- **Checks** — after « bonjour » one `limits` message `{ five_hour 37 %, seven_day 12 %, source: 'headers' }` ; the usage function was called twice with `{ skipBehaviors: true }` ; after a new session, a late tab gets five_hour 37 % and no `cache` message.
- **Data** — the chat with `[init, MEASURED, result]` and a usage stand-in answering « not available ».
- **Limits** — the usage source is not used here ; the late tab is checked for `limits` and the missing `cache` only.
</details>

### `limits : the usage endpoint when it answers ; its failure never breaks the chat`

When the usage endpoint fails, the person still gets Claude's reply and the limits from the stream.

<details><summary>Checks, data, limits</summary>

- **Checks** — with usage answering : the last `limits` has `source: 'usage'`, five_hour `{ percent: 41, … }`, seven_day `{ percent: 18, resetsAt: null }` ; with usage throwing « missing profile scope » : one `result` `success`, five_hour 37 % from the stream, no `error` message, a log line `usage: missing profile scope`.
- **Data** — usage stand-ins ; a counter makes the second answer 18 %.
- **Limits** — 18 % depends on the stand-in being called twice ; one kind of failure.
</details>

### `cache : after each reply, its lifetime from the usage, kept when a reply does not say it`

The cache clock knows whether Claude's cache lasts one hour or five minutes, which decides when a session turns cold.

<details><summary>Checks, data, limits</summary>

- **Checks** — a reply with a 1-hour cache, then one that says nothing, give `ttl` `[60, 60]`, `at` after the start and `now ≥ at` ; a new session with a 5-minute cache gives `ttl` `5` ; another new session whose reply says nothing gives `null`.
- **Data** — the `cache_creation` of each result : `{1h: 500}`, the helper's all-zero default, `{5m: 300}`, all zero.
- **Limits** — « says nothing » is played as all-zero counts, never as a missing field.
</details>
