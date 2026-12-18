# Terminal — data

The terminal keeps nothing : the process and its screen live as long as the socket. What it
passes is the socket's messages. The page itself : [README.md](README.md).

## Kept

Nothing of its own. A Terminal tab is listed with the tabs (`localStorage` `anim-studio.tabs`,
`{ kind: 'terminal', title, state: {} }`) : its title comes back after a reload, not its process
or its screen. The conversation is Claude Code's transcript, `claude/projects/-work/<id>.jsonl`.

## In the page's memory

Per Terminal tab : the xterm (5000 lines of scrollback), its socket (`null` when no process),
and the status line (« claude… », « claude --resume… », « Nouvelle session », « Session
1a2b3c4d… reprise », « claude s'est arrêté (code N). », « Connexion fermée. »).

## Passed

### The socket — `/ws/terminal?cols=<n>&rows=<n>[&resume=<uuid>]`

Refused with a bare `403` when the Origin is not the page's or the Host is not the loopback.
`cols` 1 to 1000 (80 by default), `rows` 1 to 500 (24) ; a `resume` that is not a UUID is
ignored.

| Direction | Message | When |
|---|---|---|
| page → server | `{ type: 'input', data }` (text, JSON) | a key or a paste |
| page → server | `{ type: 'resize', cols, rows }` | the tab's size changed |
| server → page | binary frames | what `claude` writes to its terminal |
| server → page | `{ type: 'no-token' }`, then close `4001` | no token |
| server → page | the busy sentence as bytes, then close | Claude answers in that session in the chat |
| server → page | `{ type: 'exit', code }`, then close | `claude` ended (`-1` when it could not start) |

A client message is 64 KiB at most ; binary frames and unknown types from the page are ignored.
Closing the socket kills the process.

### The xterm files

`GET /vendor/xterm.mjs`, `/vendor/xterm.css`, `/vendor/addon-fit.mjs`, from the app's
`node_modules`, loopback Host only, `no-store`.
