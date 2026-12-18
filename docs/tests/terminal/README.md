> Français : [README.fr.md](README.fr.md)

# Terminal — the tests (`test/terminal/`)

These tests guard the Terminal tab : only `claude` runs there, with the token in its environment
and nowhere else, behind the page's Origin and Host checks. The real server runs in the test's
process ; the PTY is a stand-in, except in the last test, where real node-pty runs a fake `claude`.

Feature page : [terminal](../../features/terminal/README.md) · The book : [README.md](../README.md)

## `test/terminal/terminal.test.mjs`

`server/terminal.mjs` behind the real `server/server.mjs`, started in-process ; the terminal
WebSocket driven like the page drives it.

### `terminal env : the token, the scrub, a terminal type — and nothing else of the server`

The terminal's process must get the token, and never the server's own secrets or an API key.

<details><summary>Checks, data, limits</summary>

- **Checks** — `terminalEnv` gives `CLAUDE_CODE_OAUTH_TOKEN` the token, `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` `'1'`, `TERM` `'xterm-256color'`, `PATH` `'/usr/bin'` ; `SECRET_OF_SERVER` and `ANTHROPIC_API_KEY` are absent.
- **Data** — an inline base environment `{ PATH, HOME, SECRET_OF_SERVER, ANTHROPIC_API_KEY }` ; a fake token `sk-ant-oat01-TESTONLY-…`.
- **Limits** — only two variables are checked as dropped, so another leaked one would pass ; `HOME` is not asserted either way.
</details>

### `terminal : /ws/terminal refuses a foreign Origin, a missing Origin and a foreign Host`

A web page open elsewhere must never get a Claude terminal holding the person's token.

<details><summary>Checks, data, limits</summary>

- **Checks** — three upgrades to `/ws/terminal` — Origin `http://evil.example`, no Origin, Host and Origin `evil.example:<port>` — each answer 403, and no PTY is spawned.
- **Data** — the in-process server ; a PTY stand-in that records its calls.
- **Limits** — the accepted case is in the next tests ; the response body is not read.
</details>

### `terminal : no token, no process — the page is told`

Without a token, the tab must say so instead of starting a `claude` that fails.

<details><summary>Checks, data, limits</summary>

- **Checks** — with no token the socket gets exactly `[{ type: 'no-token' }]`, closes with code 4001, and nothing is spawned.
- **Data** — `getToken` returning `null` ; Origin `http://localhost:<port>`.
- **Limits** — a token pasted afterwards is not tried.
</details>

### `terminal : spawns only claude, token in its env only, resume by uuid, killed with its socket`

The tab must start `claude` and nothing else, resume only a real session id, and never leave a process behind.

<details><summary>Checks, data, limits</summary>

- **Checks** — `?cols=120&rows=40` spawns one `claude`, args `[]`, cwd `/work`, 120×40, the token and the scrub in its env, and not in the server's own env ; input `bonjour\r` is written as is ; sizes `-1 × 1e9` and the text `not json` leave the last resize at `[80, 24]` ; output arrives as `{ out: … }` ; closing the socket kills the PTY. `?resume=<uuid>` gives args `['--resume', uuid]`, `?resume=--dangerously-skip-permissions` gives `[]` ; an exit code 3 sends `{ type: 'exit', code: 3 }` and closes with 1005 ; every spawn is `claude`.
- **Data** — the PTY stand-in ; the session id `aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`.
- **Limits** — the valid 90×30 resize is overwritten by the invalid one before it is read, so it is never seen alone ; the kill check rests on a 30 ms wait.
</details>

### `terminal : a session running a turn in the chat is not resumed — the pane says why, nothing spawned ; another one is`

Two Claude processes writing the same session at once would corrupt it ; the pane must explain instead.

<details><summary>Checks, data, limits</summary>

- **Checks** — resuming the busy session spawns nothing and the pane gets exactly `{ out: '\r\n' + BUSY_RESUME + '\r\n' }`, a text starting « Claude travaille dans cette session dans le chat » ; another session is resumed with `['--resume', OTHER]`.
- **Data** — a busy rule `(id) => id === SID` ; two session ids.
- **Limits** — the session never becomes free while the pane is open ; only the text's start is literal.
</details>

### `` terminal : real node-pty runs `claude` from PATH with the token, nothing else spawned ``

The stand-ins above prove nothing about node-pty itself : this one runs a real PTY, as in the container.

<details><summary>Checks, data, limits</summary>

- **Checks** — the output holds `args=[--resume <uuid>] token=set scrub=1 tty=yes`, never the token's value, and ends with `{ type: 'exit', code: 0 }`.
- **Data** — a stand-in `claude` shell script in a temporary folder put first on `PATH` ; real node-pty.
- **Limits** — « nothing else spawned » is not counted here ; a missing node-pty build fails the test instead of skipping it ; the real Claude Code never runs.
</details>
