> Français : [README.fr.md](README.fr.md)

# Sites autorisés (`network`)

![Claude, in the app container with no route to the internet, asks the gateway's proxy for a host on port 443 ; the proxy checks the list of allowed hosts and opens a tunnel to the site, or refuses and lists the host on the « Sites autorisés » page, where « Autoriser » adds it to the list ; the studio header shows how many refusals wait](schema.png)

Claude reaches the internet only through the gateway, and only the hosts on a list : Anthropic's
services, npm, a few free asset libraries. Anything else is refused and shown on « Sites autorisés »,
a page Claude cannot reach, where you may allow a site for this session or always.

## How it fits

### The flow

The numbers are the schema's arrows.

1. **CONNECT host:443** — the `app` container sits on an internal network with no route out ; its
   programs, Claude Code and its commands, go through the gateway's proxy
   (`HTTPS_PROXY=http://gateway:3128`). The proxy sees the host name and the port, never the
   content (TLS is not opened).
2. **Checks** — only port 443 ; never a private address, whether written as is or given by DNS ;
   then the host must be on the list : the base list of the image, plus what you allowed, minus
   what you removed. A plain `http://` request is refused too.
3. **Allowed : a tunnel** — the proxy connects to the very address it checked, and pipes the
   bytes both ways.
4. **Or refused : listed** — Claude's tool gets « anim-studio gateway: access to <host> is
   blocked. », with a line telling it to ask you ; the gateway counts the attempt. The studio
   header shows « Sites autorisés » with the number of sites waiting.
5. **« Autoriser »** — the page lists « Sites bloqués » with the reason and « Déjà autorisés »
   with « Retirer ». A host refused for not being on the list gets « Autoriser (cette session) »
   and « Autoriser (toujours) » ; a private address, another port or plain HTTP is never
   allowed (« jamais autorisé »).

The token check also goes out this way, to `api.anthropic.com`.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The proxy | the `gateway` container, port 3128, internal side only | checks and tunnels Claude's connections |
| « Sites autorisés » | the `gateway` container, the page's port + 2, outside side only | the refusals, the allowed hosts, « Autoriser », « Retirer » |
| The reverse proxy | the `gateway` container, the page's port and + 1 | passes the studio and the preview to `app` ; « anim-studio démarre… » meanwhile |
| The header link | the studio page | « Sites autorisés » and its count, every 10 s |

### The data

The base list is in the image ; « toujours » and « Retirer » go to a file in the `gateway-data`
volume, which survives `down`. A session allow and the refusals live in the gateway's memory
until it restarts. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `gateway/gateway.mjs` — no npm dependency. `createProxy()` (CONNECT), `createState()` (the
  list, the refusals, `allow()`, `remove()`, `persist()`), `isPrivateAddress()`, `hostMatches()`, `validHost()`,
  `createAdmin()` (the page and its API), `createReverseProxy()`, `detectAddresses()` (which side
  is internal).
- `gateway/allowlist.txt` — the base list, one host and its reason per line ; `*.example.org`
  matches the sub-domains only.
- `gateway/network.html`, `network.js`, `network.css` — the page ; it reads `/api/state` every 5 s.
- `gateway/Dockerfile` — `node:26-slim`, runs as `node`.
- `gateway/update.mjs` — the « Mettre à jour » button's back end (`/_gateway/update`, the
  `app-code` volume) : it lives in the gateway, its page is `version`'s.
- Outside the feature : the `gateway` and `app` services in `compose.yaml` (networks, ports on
  127.0.0.1 only, `gateway-data`), the proxy variables in the app's `Dockerfile`, `childEnv()` in
  `server/chat.mjs`, `pollNetwork` in `web/app.js`, `server/token.mjs`.

### Formats

- The list file, the page's API, the proxy's answers : [DATA.md](DATA.md).
- Private addresses : the IPv4 reserved blocks (10/8, 127/8, 172.16/12, 192.168/16, 100.64/10…)
  and any IPv6 outside `2000::/3` (or in `2001:db8::/32`) ; an IPv4
  written as IPv6 is judged as IPv4.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/network/](../../tests/network/README.md)
- `test/network/gateway.test.mjs` — the shipped list, host matching, private addresses, the
  Origin rule, session and always, CONNECT refusals by reason, the tunnel to the checked
  address, the page's headers, the reverse proxy and its starting and stuck pages.
- `test/version/version.test.mjs` — `/_gateway/version` on the page's origin only.
- `test/token-pin/token.test.mjs` — the proxy variables passed to Claude Code (`childEnv()`).
- Not tested : the page itself (`network.js`), the header link, `POST /api/remove`, the plain
  HTTP refusal, `detectAddresses()`, a broken `allowlist.json` at start.

### Invariants

- The page that allows hosts listens only on the outside side : Claude cannot add a host for itself.
- Never a port other than 443, never a private address, whatever the list says.
- The tunnel goes to the address that was checked, not to a new lookup of the name.
- Every change on the page needs a loopback Host and the page's own Origin.

</details>
