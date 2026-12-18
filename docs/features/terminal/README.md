> Français : [README.fr.md](README.fr.md)

# Terminal (`terminal`)

![The Terminal tab opens a WebSocket to the terminal server, which checks that Claude is not answering in that session in the chat, starts claude in a pseudo-terminal in /work, and relays the screen and the keys ; claude writes the same session transcript as the chat](schema.png)

Terminal runs Claude Code itself in a tab : « Lancer claude » starts a new session, « Reprendre
la session choisie » opens the one selected on the left, the same session the chat shows. Only
`claude` runs there, never a shell. Each Terminal tab has its own process.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **WebSocket** — the tab opens `/ws/terminal` with its size, and `resume=<id>` to take the
   session selected in the rail. Without a token, the tab says « Colle ton token d'abord (bouton « Pas
   de token » en haut à droite) : … » and its buttons are off ; the server refuses too.
2. **Busy ?** — a session where Claude is answering in the chat is not opened : the terminal
   writes « Claude travaille dans cette session dans le chat : attends la fin de sa réponse (ou
   arrête-la), puis rouvre le terminal sur cette session. » and closes.
3. **Starts** — the server starts `claude` (or `claude --resume <id>`) in a pseudo-terminal, in
   `/work`, with the same environment as the chat's Claude : the token in its own environment
   only, its commands scrubbed of it.
4. **Screen and keys** — the output goes to the tab as bytes, drawn by xterm.js ; the keys and
   the tab's size come back. When `claude` ends, the tab says « claude s'est arrêté (code N). ».
5. **Same session** — `claude` writes the same transcript the chat reads, so the conversation
   carries on in either place.

« Fermer le terminal », closing the tab or reloading the page closes the socket, and the server
stops the process. A reloaded Terminal tab comes back empty, its title kept.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The Terminal tab | the page | xterm.js, the bar, one socket per tab, « Terminal 2 », « Terminal 3 »… |
| The terminal server | the `app` container | `/ws/terminal`, the checks, the process, the xterm files |
| `claude` | the `app` container, one per open tab | Claude Code, interactive, in `/work` |

### The data

Nothing is kept by this feature : the process and its screen live as long as the socket. The
conversation is Claude Code's own transcript, the chat's. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/terminal.mjs` — `createTerminal({ getToken, version, cwd, running })` : `upgrade()`
  (path, Origin, Host), `start()` (token, busy check, `spawn('claude', …)` with node-pty, the
  relay), `serve()` (`/vendor/xterm.mjs`, `/vendor/xterm.css`, `/vendor/addon-fit.mjs`, from the
  app's `node_modules`), `terminalEnv()`.
- `web/terminal.js` — `ensure()` (an xterm and its box per tab), `start()`, `refresh()` (the token
  notice), the bar. `web/terminal.css` — its look.
- Outside the feature : `childEnv()` and `running()` in `server/chat.mjs`, the tab kinds and
  numbering in `web/tabs.js`, `originAllowed()` in `server/origin.mjs`.

### Formats

- The socket's messages : [DATA.md](DATA.md).
- Size : 80 × 24 by default, 1000 × 500 at most ; a client message is 64 KiB at most.
- `@xterm/xterm` 6.0.0, `@xterm/addon-fit` 0.11.0, `node-pty` 1.1.0 (built in its own image stage).

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/terminal/](../../tests/terminal/README.md)
- `test/terminal/terminal.test.mjs` — the environment (token, scrub, nothing else), Origin and
  Host refused, no token, only `claude` with `--resume`, size and resize, exit relayed, close
  kills, a busy session refused, and a real node-pty run with a stand-in `claude`.
- `test/layout/layout-views.test.mjs` — the tab's numbering, its × title, focus, « Fermer le terminal ».
- `test/layout/tabs.test.mjs` — numbering, a reloaded terminal comes back empty.
- Not tested : xterm in a real browser, several Terminal tabs in the page, a token change while
  a terminal runs, a failed start.

### Invariants

- Only `claude` is ever started, with no argument but `--resume <uuid>`.
- The token reaches `claude`'s environment only, never Claude's commands nor the page.
- A session where Claude is answering in the chat is never opened here.
- A process never outlives its socket.

</details>
