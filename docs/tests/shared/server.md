> Français : [server.fr.md](server.fr.md)

# `test/shared/server.test.mjs`

The server's first promises : only the person's own page talks to it, Claude never runs without a token, and the token never comes back out. Chapter : [README.md](README.md)

## `test/shared/server.test.mjs`

`server/origin.mjs` in Node ; `server/chat.mjs` with a stand-in for the Agent SDK (« no richer than the SDK's ») ; the real `server/server.mjs` started in-process, with `server/token.mjs` and a stand-in `fetch`.

### `origin : Host must be loopback, writes need Origin === http://Host`

These two rules keep every other website, and DNS rebinding, away from the studio's API.

<details><summary>Checks, data, limits</summary>

- **Checks** — `hostAllowed` : true for `localhost:26300` and `127.0.0.1:27000`, false for `evil.example:26300`. `originAllowed` for a write : true for Origin `http://localhost:26300` on that Host, false for `http://localhost:26301`, for `null`, for none ; for a read : true with `sec-fetch-site: same-origin`, false with no header.
- **Data** — inline header objects.
- **Limits** — no `[::1]` Host, no Host without a port ; a `cross-site` read is tried in the HTTP test below.
</details>

### `chat : no token, no Claude`

Without a token the chat must say so, not start an SDK query that fails half-way.

<details><summary>Checks, data, limits</summary>

- **Checks** — sending `bonjour` with no token gives exactly `[{ type: 'error', message: 'no-token' }]`, and the SDK stand-in is never called.
- **Data** — the SDK stand-in, a recording client.
- **Limits** — other messages sent meanwhile (the `state`) are not checked.
</details>

### `chat : streams, relays AskUserQuestion, and the answer reaches the tool input`

The heart of the chat : text streams in, Claude's questions reach the page, and the person's answer reaches Claude.

<details><summary>Checks, data, limits</summary>

- **Checks** — the SDK gets the prompt `une animation`, `bypassPermissions`, cwd `/work` and the token in its env ; the page gets the delta `Je `, one question « Quel fond ? » ; a tab opened later sees it pending ; the answer `Vert` comes back to the SDK as `allow` with `answers: { 'Quel fond ?': 'Vert' }` and the question's header `Fond` ; one result, then `busy` false and the session id ; nothing sent to the page holds the token.
- **Data** — the SDK stand-in : an `init`, a stream delta, one single-choice question (Noir, Vert), a text, a success.
- **Limits** — one question, single choice ; Stop (`interrupt`) is not run here ; a fixed 10 ms wait.
</details>

### `chat : resume restarts on the chosen session and replays its text`

Picking a session on the left must show its conversation, and the next message must continue that session.

<details><summary>Checks, data, limits</summary>

- **Checks** — `resume` with `not-a-uuid` sends no history ; with a uuid, the history is `[{ role: 'user', text: 'avant' }, { role: 'assistant', text: 'réponse' }]`, the tool call left out ; the next `send` asks the SDK to resume that session.
- **Data** — two stored messages, the assistant's with a text and a `tool_use`.
- **Limits** — a session with no stored messages is not tried.
</details>

### `HTTP : foreign Origin refused, token kept out of responses, only web/ files served`

A pasted token must be storable only from the page, readable by nobody, and the server must serve nothing outside `web/`.

<details><summary>Checks, data, limits</summary>

- **Checks** — `POST /api/token` from `http://evil.example` answers 403 and stores nothing ; from the page it answers 200, stores the token, tells the chat once, and the answer does not hold it ; `GET /api/token` never holds it, and answers 403 `cross-site` ; `/` sends `frame-ancestors 'none'` ; `/../package.json` answers 404 ; Host `evil.example` answers 403.
- **Data** — `createTokenStore` with a `fetch` stand-in answering 404 to everything ; a fake token.
- **Limits** — only a raw `../` is tried, not `%2e%2e`.
</details>

### `WebSocket : refused from a foreign Origin`

The chat's WebSocket carries everything Claude does : another site must not open it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/ws` from `http://evil.example` answers 403 ; from the page's own Origin the first message arrives.
- **Data** — the server in-process ; a chat stand-in that sends `{"type":"state"}` on attach.
- **Limits** — `/ws` only ; a foreign Host with a good Origin is tried in `test/terminal/terminal.test.mjs`, for the terminal.
</details>
