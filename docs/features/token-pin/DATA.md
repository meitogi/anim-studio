# token-pin — data

## Kept

**The kept token** — in the browser's IndexedDB of the studio page's origin
(`http://127.0.0.1:24300` by default ; `localhost` or another port is another, empty vault) :
database `anim-studio`, store `vault`, key `access`. Written by `web/vault.js`. Lives until
« Oublier », 5 wrong codes, a new token kept, or a token Claude refuses.

| Field        | Type                  | Meaning                                                                                                                         |
| ------------ | --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `v`          | number                | format version, `1`                                                                                                             |
| `kind`       | `'pin'` \| `'phrase'` | what the unlock screen asks for                                                                                                 |
| `salt`       | `Uint8Array(16)`      | PBKDF2 salt, random at each seal                                                                                                |
| `iv`         | `Uint8Array(12)`      | AES-GCM IV, random at each seal                                                                                                 |
| `iterations` | number                | PBKDF2-SHA-256 iterations used, `600000` today, kept per record                                                                 |
| `data`       | `ArrayBuffer`         | the token, AES-256-GCM encrypted with its tag ; additional data `anim-studio vault v1\|<kind>\|<iterations>`                    |
| `triesLeft`  | number                | 5 after a seal or a good code ; read and lowered in one transaction before each check ; 0 after a wrong code deletes the record |

```json
{
	"v": 1,
	"kind": "pin",
	"salt": "<16 bytes>",
	"iv": "<12 bytes>",
	"iterations": 600000,
	"data": "<94 bytes>",
	"triesLeft": 5
}
```

**The token** — in the server process's memory (`server/token.mjs`), never on disk, never in the
server's own env, until the studio stops. **The token's issue date** — `localStorage`
`anim-studio.tokenIssued`, `YYYY-MM-DD`, no secret.

Neither the code nor the key is stored : the key is derived at each check, from the code after
Unicode NFKC with single spaces, and is not extractable.

## In the page's memory

The plain token, only between a paste and « Garder » / « Pas cette fois » (the module variable
`pending` in `web/unlock.js`), and between decrypting and the `POST /api/token` that follows.
The typed code is emptied from its field when the unlock window closes.

## Passed

| Message               | Direction                                 | Shape                                                                                                  |
| --------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `anim:token-missing`  | app.js → unlock.js, DOM event, cancelable | no detail ; cancelled by the vault, which opens « Déverrouiller le studio » or the token window itself |
| `anim:token-accepted` | app.js → unlock.js, DOM event, cancelable | `detail` : the pasted token, after the server accepted it ; cancelled to show the keep step            |
| `anim:token-changed`  | unlock.js → app.js, DOM event             | no detail ; app.js re-reads `GET /api/token`                                                           |
| `POST /api/token`     | page → server, unchanged                  | `{ "token": "sk-ant-oat01-…" }` → `{ "state": "valid" \| "refused" \| "unknown", … }`                  |

```json
{ "token": "sk-ant-oat01-…" }
```
