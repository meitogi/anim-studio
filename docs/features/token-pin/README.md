> Français : [README.fr.md](README.fr.md)

# Déverrouiller le studio (`token-pin`)

![Your code opens a key in the page, the key opens the token sealed in the browser, the token goes to the server's memory and the claude process ; Claude's pages and commands never reach it](schema.png)

After pasting your Claude token, you can keep it in this browser, encrypted behind a 6-digit code
or a passphrase. At the next start, « Déverrouiller le studio » asks for the code instead of the
token. Five wrong codes erase it.

## How it fits

### The flow

Keeping : once the server accepts a pasted token, Paramètres › Token asks « Garder ton accès dans
ce navigateur ? » — a code typed twice, or « Phrase de passe plutôt qu'un code ». Unlocking, at a
start where the server has no token and this browser keeps one (the numbers are the schema's
arrows) :

1. **Code + salt** — « Déverrouiller le studio » takes the six digits (they submit by
   themselves) or the phrase ; PBKDF2 turns it, with the record's salt, into a key. One try is
   spent before this starts.
2. **Sealed token** — the record comes from the page's IndexedDB.
3. **Decrypt** — the key opens it. A wrong code says how many tries are left ; the fifth erases
   the record and opens Paramètres › Token to paste again.
4. **POST /api/token** — the page sends the token exactly as a pasted one, then drops it. A token
   Claude no longer accepts is erased, with the reason.
5. **Env of the child** — the server keeps it in memory and gives it to the `claude` process,
   whose commands never see it.

« Code oublié ? Recolle ton accès. » opens Paramètres › Token ; a token kept there replaces the
old one, « Pas cette fois » erases it. With an access kept, Paramètres › Token starts with it
(« Déverrouiller » while the server has none, « Changer le code », « Oublier ») ; the paste steps
fold behind « Coller un nouveau token ». Who can read what : [SECURITY.md](SECURITY.md).

### The parts

| Part                        | Where it runs                | What it does                                                 |
| --------------------------- | ---------------------------- | ------------------------------------------------------------ |
| The vault                   | the page                     | derives the key, seals and opens the token, counts the tries |
| « Déverrouiller le studio » | the page, at start           | the 6 boxes or the phrase, the tries left                    |
| The keep line               | the page, Paramètres › Token | keep after a paste, change the code, forget                  |
| The server                  | the `app` container          | holds the token in memory, unchanged since 0.1               |

### The data

One record in the browser's IndexedDB, on the studio page's address : the sealed token, its salt
and IV, the iteration count, the kind (code or phrase) and the tries left. Neither the code nor
the key is stored. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `web/vault.js` — `createVault()` : `info`, `seal`, `unseal`, `forget` ; `idbStore()` (with
  `spend`, the try in one transaction) ; `secretProblem()`, `normalize()` ; `ITERATIONS`,
  `TRIES`.
- `web/unlock.js`, `web/unlock.css` — the `#unlock` dialog, the `#keep` step and line, the code
  boxes (in « Choisis un code », the digit just typed shows 800 ms, then a dot).
- `web/app.js` — the token form ; sends `anim:token-missing` and `anim:token-accepted`
  (cancelable), listens for `anim:token-changed`. It knows nothing of the vault.
- `server/token.mjs` — the token in the server's memory.

### Formats

- PBKDF2-SHA-256, 600 000 iterations, 16-byte salt ; AES-256-GCM, 12-byte IV, a fresh salt and
  IV at each seal, the key not extractable ; `kind` and the iterations bound as additional data.
- The secret is keyed after Unicode NFKC, trimmed, single spaces. A code is 6 digits ; a phrase
  4 words and 16 letters at least.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/token-pin/](../../tests/token-pin/README.md)
- `test/token-pin/vault.test.mjs` — Node's WebCrypto : round trip, wrong code, erase at 5, the
  try spent first, two checks at once, an altered record, no clear text in the record.
- `test/token-pin/unlock-dom.test.mjs` — jsdom against the real `index.html` : what reaches
  `/api/token`, the countdown, the erase, a double submit, change, forget, no « token » on the
  unlock screen.
- Not tested in Node : IndexedDB itself (`idbStore`) ; it ran in Chrome before the transaction
  for `spend` was added.

### Invariants

- The plain token is never stored, and lives in the page only between a paste and « Garder »,
  or between decrypting and the POST.
- A try is spent before any derivation ; 0 tries left means no record.
- Nothing on the server changed : the vault ends in the same `POST /api/token` as a paste.

</details>
