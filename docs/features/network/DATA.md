# Sites autorisés — data

What the gateway keeps (the list, your changes, the refusals) and what it passes (the page's API,
the proxy's answers). The page itself : [README.md](README.md).

## Kept

### The base list — `gateway/allowlist.txt`, in the image

One `host  # reason` per line ; `#` comments and blank lines skipped ; `*.parent` matches the
sub-domains of `parent`, not `parent` itself. Read once at start ; the image is read-only.

### Your changes — `/data/allowlist.json`, volume `gateway-data`

| | |
|---|---|
| Written by | `persist()` in `gateway/gateway.mjs`, through `allowlist.json.tmp` then a rename, on « Autoriser (toujours) » and « Retirer » |
| Read | once, when the gateway starts ; a broken file is ignored, and replaced at the next change |
| Lifetime | survives restarts and `down` ; the code never deletes it |

| Field | Type | Meaning |
|---|---|---|
| `added` | string[] | hosts allowed « toujours » |
| `removed` | string[] | base hosts you took off with « Retirer » |

```json
{ "added": ["fonts.example.net"], "removed": [] }
```

## In the gateway's memory

Lost when the gateway restarts.

| What | Shape |
|---|---|
| Session allows | a list of hosts (« Autoriser (cette session) ») |
| Refusals | by host (`host:port` for a port refusal) : `{ host, reason, count, first, last }`, ISO dates ; `reason` is `not-allowed`, `private-address`, `port` or `plain-http` ; an allowed host's refusal is dropped |

## Passed

### The page's API — the page's port + 2, outside side only

Every answer carries a policy forbidding frames. A Host other than `localhost`, `127.0.0.1` or
`[::1]`, or an API call or change whose Origin is not the page's (a GET without Origin needs
`Sec-Fetch-Site: same-origin`), gets 403 `origin refused`.

| Request | Answer |
|---|---|
| `GET /api/state` | `{ refusals: [{ host, reason, count, first, last }], allowed: [{ host, scope }] }`, newest refusal first ; `scope` is `base`, `always` or `session` |
| `POST /api/allow` `{ host, scope }` (JSON) | the new state ; `scope: 'always'`, anything else means the session |
| `POST /api/remove` `{ host }` (JSON) | the new state |
| errors | 415 `json only`, 400 `bad json` (or over 4096 characters), 400 `invalid host`, 404 `not found` |

### The proxy — port 3128, internal side only

| Request | Answer |
|---|---|
| `CONNECT host:443`, allowed | `200 Connection Established`, then the bytes |
| refused (another port, a private address, not on the list) | `403` with « anim-studio gateway: access to <host> is blocked. » |
| a plain HTTP request | `403`, reason `plain-http` |
| an unreadable target / DNS or connection failure | `400` / `502` |

### On the studio's own port

The gateway answers `GET /_gateway/status` → `{ refusals: <number> }` (the hosts waiting for
« Autoriser ») and `GET /_gateway/version`, and `/_gateway/update` (the « Mettre à jour » button, described by
`version`) ; every other request goes to the `app` container.
