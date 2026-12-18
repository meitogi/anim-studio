> Français : [README.fr.md](README.fr.md)

# Token and its code

## In short

![The code opens the key, the key opens the sealed token, the token goes to the server's memory ; the core never reaches the browser](schema.png)

The studio needs your Claude token (`claude setup-token`). The server holds it in memory only,
so a restart forgets it. After pasting it, you can keep it **in this browser, encrypted behind a
6-digit code** (or a passphrase) : at the next start, « Déverrouiller le studio » asks for the
code instead. 5 wrong codes erase it.

## How it fits

**Paste, then keep.** Paramètres › Token takes the pasted token as before. Once the server
accepts it, the same window asks « Garder ton accès dans ce navigateur ? » : a code typed twice,
or « Phrase de passe plutôt qu'un code » (4 words or more). « Pas cette fois » keeps nothing.

**Start.** When the server has no token and this browser keeps one, the page opens
« Déverrouiller le studio » : 6 boxes, the six digits submit by themselves. The page decrypts the
token and sends it to the server exactly as a pasted one ; nothing on the server changed.

**Wrong codes.** Each wrong code says how many tries are left. The fifth erases the kept token
and opens Paramètres › Token to paste it again. « Code oublié ? Recolle ton accès. » goes there
directly ; a new token kept replaces the old one, « Pas cette fois » erases it.

**Paramètres › Token** then shows « Ton accès est gardé dans ce navigateur » with
« Changer le code » (the current code first : a wrong one spends a try) and « Oublier ».
A token Claude no longer accepts is erased after unlocking, with the reason.

The screens say « ton accès à Claude », never « token ». Who can read what, and what this does
not stop : [SECURITY.md](SECURITY.md).

## Technical

| File                                                                            | Role                                                                                                                          |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [web/vault.js](../../../web/vault.js)                                           | `createVault()` : `info`, `seal`, `unseal`, `forget` ; `idbStore()` ; `secretProblem()` ; `ITERATIONS` (600 000), `TRIES` (5) |
| [web/unlock.js](../../../web/unlock.js) · [unlock.css](../../../web/unlock.css) | the `#unlock` dialog, the `#keep` step and line of Paramètres › Token, the code boxes                                         |
| [web/app.js](../../../web/app.js)                                               | the token form ; sends `anim:token-missing`, `anim:token-accepted` (cancelable) and listens for `anim:token-changed`          |
| [server/token.mjs](../../../server/token.mjs)                                   | the token in the server's memory, unchanged                                                                                   |

WebCrypto only : PBKDF2-SHA-256 turns the code into a non-extractable AES-256-GCM key, with a
fresh 16-byte salt and 12-byte IV at each seal. A try is written to IndexedDB **before** the
derivation starts, so closing the tab during a check still spends it. app.js knows nothing of the
vault : the three events link them, and its tests (which run app.js without its imports) stay
as they were.

Stored data : [DATA.md](DATA.md). Tests : `node --test test/token-pin/*.test.mjs` — the vault on
Node's WebCrypto (round trip, wrong code, erase at 5, the try spent first, two checks at once,
an altered record, the record holds no clear text) and the screens in jsdom against the real index.html (what reaches `/api/token`,
the countdown, the erase, a double submit, change, forget, no « token » on the unlock screen).
IndexedDB itself (`idbStore`) is exercised in a real browser only. The schema's
source is [schema.excalidraw](schema.excalidraw).
