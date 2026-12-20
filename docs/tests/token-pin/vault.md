> Français : [vault.fr.md](vault.fr.md)

# `test/token-pin/vault.test.mjs`

The vault that keeps the token in the browser, sealed behind a code or a phrase.
Chapter : [README.md](README.md)

## `test/token-pin/vault.test.mjs`

Unit : `web/vault.js` (`createVault`, `secretProblem`) on Node's own WebCrypto ; IndexedDB replaced by
a memory store with the same methods ; 1 000 iterations instead of the shipped count, except in the
last test.

### `the shipped count is OWASP’s floor or more, and 5 tries`

A lowered key-derivation count would make a stolen record quick to crack ; the number of tries is
what the screens promise.

<details><summary>Checks, data, limits</summary>

- **Checks** — `ITERATIONS >= 600000`, `TRIES === 5`.
- **Data** — the two exported constants.
- **Limits** — constants only : that a default vault really uses `ITERATIONS` is not asserted (see
  the last test).
</details>

### `seal then unseal with the right code gives the token back, tries reset to 5`

The right code must give the exact token back, or every restart ends with « Recolle ton accès ».

<details><summary>Checks, data, limits</summary>

- **Checks** — after `seal(TOKEN, '482913', 'pin')`, `info()` is `{ kind: 'pin', triesLeft: 5 }` ;
  `unseal('482913')` is `{ ok: true, token: TOKEN }` ; the record's `triesLeft` is 5.
- **Data** — a fake token `sk-ant-oat01-` + 40 « x » + `-fake` ; the code `482913`.
- **Limits** — memory store and 1 000 iterations.
</details>

### `the stored record holds no token in clear, a 16-byte salt and a 12-byte IV, fresh at each seal`

What sits in the browser's storage must be useless without the code : no token in clear, a new
salt and IV each time.

<details><summary>Checks, data, limits</summary>

- **Checks** — neither the ciphertext bytes nor the whole record's JSON contain `sk-ant` ; `salt`
  is 16 bytes, `iv` 12, `iterations` 1000 ; a second seal gives another salt and IV.
- **Data** — the fake token, code `482913`.
- **Limits** — only the text `sk-ant` is searched : the rest of the token in clear would pass.
</details>

### `a wrong code gives no token and spends one try ; the right one after it still works`

A wrong code must cost one try and nothing more : the right code typed next still opens.

<details><summary>Checks, data, limits</summary>

- **Checks** — `unseal('000000')` is `{ ok: false, triesLeft: 4 }`, `info()` says 4 ; then
  `unseal('482913')` gives the token and `info()` says 5 again.
- **Data** — code `482913`, one wrong code.
- **Limits** — one wrong try before the right one.
</details>

### `5 wrong codes erase the record : the right code then finds nothing`

After five wrong codes the sealed token must be gone, so guessing cannot go on.

<details><summary>Checks, data, limits</summary>

- **Checks** — tries left over five wrong codes are `[4, 3, 2, 1, 0]` ; the store is empty ;
  `info()` is `null` ; `unseal('482913')` is `{ ok: false, absent: true }`.
- **Data** — codes `000000` to `000004`.
- **Limits** — the erase goes through the memory store's `del`, not IndexedDB.
</details>

### `the try is spent before the derivation : a check that never finishes still counts`

Closing the tab during the slow check must not give a free try : the counter goes down first.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `subtle.importKey` never resolving, 20 ms after an `unseal('000000')` the
  record's `triesLeft` is 4.
- **Data** — a `crypto.subtle` whose `importKey` hangs ; a record sealed beforehand with the real one.
- **Limits** — relies on `importKey` being the first step of the derivation ; a fixed 20 ms wait.
</details>

### `a passphrase vault : the phrase opens it, typed with other spaces or composed accents too ; another phrase does not`

The phrase must open the vault however the keyboard writes spaces and accents, and a near miss must
not.

<details><summary>Checks, data, limits</summary>

- **Checks** — a phrase vault reports `{ kind: 'phrase', triesLeft: 5 }` ;
  `cheval correct pile agrafe ete` (no accent) gives `{ ok: false, triesLeft: 4 }` ; the phrase with
  extra spaces and decomposed accents gives the token.
- **Data** — the phrase `cheval correct pile agrafe été`.
- **Limits** — the « other phrase » is the same one without its accent ; one phrase only.
</details>

### `two checks at once spend two tries : the counter is read and lowered in one step`

Two checks sent together must each cost a try, or a script could guess twice for the price of one.

<details><summary>Checks, data, limits</summary>

- **Checks** — two parallel wrong `unseal` give tries left `[3, 4]` ; the record says 3.
- **Data** — codes `000000` and `000001` at once.
- **Limits** — two calls in one process over the memory store, not two tabs over IndexedDB.
</details>

### `a record whose kind was changed does not open, even with the right code`

Someone editing the stored record (code turned into phrase) must not open it nor learn anything.

<details><summary>Checks, data, limits</summary>

- **Checks** — a record whose `kind` is changed to `phrase` answers `unseal('482913')` with
  `{ ok: false, triesLeft: 4 }`.
- **Data** — a sealed record, rewritten by the test.
- **Limits** — only `kind` is changed ; salt, IV and data are left alone.
</details>

### `codes and phrases too weak are refused before anything is stored`

A code or phrase too weak must be refused with the sentence the screen shows, before anything is
kept.

<details><summary>Checks, data, limits</summary>

- **Checks** — `secretProblem` gives `Le code fait 6 chiffres.` for `12345` and `12345a`, `''` for
  `482913`, `Au moins 4 mots, séparés par des espaces.` for three words, `Au moins 16 lettres…` for
  `a b c d`, `''` for `cheval correct pile agrafe` ; `seal` with `123` rejects (`6 chiffres`) and
  stores nothing.
- **Data** — inline codes and phrases.
- **Limits** — the 16-letter rule is tried with one short phrase, not at its boundary.
</details>

### `forget erases the record`

« Oublier » in Paramètres must really remove the sealed token from the browser.

<details><summary>Checks, data, limits</summary>

- **Checks** — after `seal` then `forget()`, `info()` is `null`.
- **Data** — the memory store.
- **Limits** — `forget` on an empty store is not tried.
</details>

### `the shipped count, measured here : one derivation of 600 000 iterations`

The real derivation must stay fast enough to unlock the studio without a long wait.

<details><summary>Checks, data, limits</summary>

- **Checks** — one `seal` with a default vault takes under 5 000 ms ; the record it stored holds `iterations` equal to `ITERATIONS` and at least 600 000.
- **Data** — the memory store, the default count.
- **Limits** — a ceiling that depends on the machine ; the count is read back from the stored record, not from the derivation itself.
</details>
