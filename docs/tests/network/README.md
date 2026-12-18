> Français : [README.fr.md](README.fr.md)

# Network — the tests (`test/network/`)

These tests guard the gateway, the only way Claude reaches the internet : the shipped list of
hosts, the refusal of private addresses, the CONNECT proxy, the « Sites autorisés » page's API and
the reverse proxy in front of the studio. Unit checks on its helpers, then the real proxies on
local ports, with a stand-in DNS.

Feature page : [network](../../features/network/README.md) · The book : [README.md](../README.md)

## `test/network/gateway.test.mjs`

`gateway/gateway.mjs` : its helpers in Node, then its CONNECT proxy, admin page and reverse proxy
started in-process on free ports.

### `the shipped allowlist parses to hosts only, every line justified`

A broken or unexplained line in the allowlist would open or close the internet for Claude without anyone noticing.

<details><summary>Checks, data, limits</summary>

- **Checks** — `parseAllowlist` of the real file holds `api.anthropic.com` and `registry.npmjs.org` ; every host passes `validHost` ; every non-comment line carries a `#` followed by text.
- **Data** — the shipped `gateway/allowlist.txt`.
- **Limits** — only two hosts are named, so a dropped host passes ; « justified » means some text after `#`, not a true reason.
</details>

### `host matching : exact, wildcard, no suffix tricks`

Without it, `evilapi.anthropic.com` or `api.anthropic.com.evil.net` could pass as an allowed host.

<details><summary>Checks, data, limits</summary>

- **Checks** — `hostMatches` with `['api.anthropic.com', '*.example.org']` : true for `api.anthropic.com` and `cdn.example.org` ; false for `evilapi.anthropic.com`, `api.anthropic.com.evil.net`, `example.org`, `badexample.org`.
- **Data** — inline hosts.
- **Limits** — no uppercase, trailing dot or port in the input ; only the `*.domain` wildcard form.
</details>

### `private addresses`

Claude must never reach the machine, the local network or a cloud metadata address through the gateway.

<details><summary>Checks, data, limits</summary>

- **Checks** — `isPrivateAddress` is true for 13 addresses (`10.1.2.3`, `127.0.0.1`, `172.16.0.1`, `172.31.255.255`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `0.0.0.0`, `::1`, `fe80::1`, `fd00::1`, `::ffff:10.0.0.1`, `224.0.0.1`), false for `1.1.1.1`, `160.79.104.10`, `172.32.0.1`, `2606:4700::1111`, `::ffff:8.8.8.8`, and true for `not-an-ip` (refused when unsure).
- **Data** — inline addresses.
- **Limits** — each range is probed at one or two points ; the mapped IPv6 form with one private and one public address only.
</details>

### `CONNECT targets`

The proxy reads the host and port Claude asks for ; a misread target would check one host and dial another.

<details><summary>Checks, data, limits</summary>

- **Checks** — `splitTarget('Example.COM:443')` gives `{ host: 'example.com', port: 443 }`, `'[::1]:443'` gives `{ host: '::1', port: 443 }`, `'nonsense'` gives `null`.
- **Data** — three inline strings.
- **Limits** — no out-of-range port, no host without a port besides `nonsense`.
</details>

### `Origin rule : loopback Host, Origin equal to Host for writes`

Another web page open in the browser must not be able to allow a site on the person's behalf.

<details><summary>Checks, data, limits</summary>

- **Checks** — `originAllowed` for a write : true for Host `localhost:26302` with Origin `http://localhost:26302` ; false for Origin `http://localhost:26300`, for no Origin, and for Host and Origin `evil.example:26302`. For a read : true with `sec-fetch-site: same-origin`, false with `cross-site`.
- **Data** — inline header objects, no socket.
- **Limits** — a read with no `sec-fetch-site` is not asserted ; `127.0.0.1` is never used as the Host.
</details>

### `state : session and permanent additions, base removal, persistence`

« Pour cette session » must be forgotten at restart and « Toujours » kept ; a removed base host must stay removed.

<details><summary>Checks, data, limits</summary>

- **Checks** — a refusal is pending until `allow('example.com', 'session')` ; `allow('example.net', 'always')` and `remove('api.anthropic.com')` ; a second state on the same file allows `example.net`, not `example.com`, not `api.anthropic.com`, until it is allowed again.
- **Data** — `allowlist.json` in a temporary folder ; base hosts `['api.anthropic.com']`.
- **Limits** — the file's content is never read ; a missing or corrupt file is not tried.
</details>

### `CONNECT proxy refuses : unknown host, other port, private IP, name resolving to private`

This is the gateway's core promise : nothing off the list, no other port, no private address even behind a name.

<details><summary>Checks, data, limits</summary>

- **Checks** — CONNECT to `example.com:443`, `api.anthropic.com:80`, `10.0.0.1:443`, `[::1]:443`, `rebind.test:443` each answer ` 403 ` ; the refusals map to `not-allowed`, `port`, `private-address` ×3 ; only one is pending (the one a person could allow).
- **Data** — base hosts `api.anthropic.com`, `rebind.test` ; a stand-in DNS answering `10.0.0.5` for every name ; the proxy on a free port.
- **Limits** — the real resolver never runs ; only the status line is read.
</details>

### `CONNECT proxy tunnels an allowed host to the address it checked`

The proxy must dial the address it checked, not resolve the name again (a DNS rebinding hole).

<details><summary>Checks, data, limits</summary>

- **Checks** — CONNECT to `echo.test:443` answers ` 200 ` and the dial goes to `93.184.216.34:443`, the address the stand-in DNS returned.
- **Data** — a local echo server ; `net.connect` replaced for the test to record the target and reach the echo server.
- **Limits** — no byte goes through the tunnel, so the relay itself is not proven ; the echo server is left open.
</details>

### `admin API : own Origin only, never framed, Host must be loopback`

« Sites autorisés » is where sites get allowed : only that page itself may change the list, and it cannot be framed.

<details><summary>Checks, data, limits</summary>

- **Checks** — `POST /api/allow` answers 403 for Origin `http://localhost:26300`, `http://evil.example`, and a foreign Host with its matching Origin, and nothing is allowed ; its own Origin with `{ host: 'example.com', scope: 'session' }` answers 200 and allows it ; `{ host: 'bad host!' }` answers 400 ; `GET /` sends `frame-ancestors 'none'` and `x-frame-options: DENY`.
- **Data** — a state with `example.com` refused ; the admin server on a free port.
- **Limits** — only `/api/allow` is tried, never the `always` scope ; a foreign Host with a loopback Origin is not.
</details>

### `reverse proxy : HTTP and WebSocket reach the app untouched, status counts refusals`

The page reaches the studio through this proxy : a changed header or a dropped WebSocket would break the whole page.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GET /x?y=1` reaches the app as `127.0.0.1:<port> http://localhost:26300 /x?y=1` (Host, Origin, URL) ; `/_gateway/status` answers `{ refusals: 1 }` ; a WebSocket to `/ws` receives `hello http://localhost:26300`.
- **Data** — an app echoing what it receives, with a WebSocket server, on a free port ; one refusal in the state.
- **Limits** — one WebSocket message, no binary frame ; the app is closed only when every assertion passes.
</details>

### `reverse proxy : app down → « démarre » ; down for more than 30 s → the likely cause (folder moved), its folder and both install lines ; up again → the app`

When the studio does not start, the page must say why and give the line that fixes it, not a blank error.

<details><summary>Checks, data, limits</summary>

- **Checks** — the install lines are those of `web/version.js` ; `STUCK_AFTER` is 30 000 ms. App down : 502 with « anim-studio démarre… », refresh every 2 s, still so at +30 000 ms ; at +30 001 ms « Le studio ne démarre pas. », the folder escaped (`&#60;animations&#62;`), the sentence on moving it back, both install lines (`&` escaped), refresh 15 s ; with no folder known « déplacé, renommé ou supprimé. ». An app gone past 30 s shows « ne démarre pas », answers `app` once back on its port, and a new failure starts at « démarre… » again.
- **Data** — a clock the test moves (no real wait) ; the folder `/Users/kev/Mes <animations>/anim-studio` ; a closed port ; small app servers.
- **Limits** — the escaping is tried on `<`, `>`, `&` only ; one 20 ms sleep ; it assumes the closed port stays free.
</details>
