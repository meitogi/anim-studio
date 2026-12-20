> Français : [unlock-dom.fr.md](unlock-dom.fr.md)

# `test/token-pin/unlock-dom.test.mjs`

The screens around the kept access : « Garder », « Déverrouiller le studio », Paramètres › Token.
Chapter : [README.md](README.md)

## `test/token-pin/unlock-dom.test.mjs`

Screen in jsdom : the real `web/index.html` with `settings.js`, `shortcuts.js`, `unlock.js`,
`copy.js`, `app.js`, and the real `vault.js` on Node's WebCrypto (1 000 iterations) ; only IndexedDB
is a memory store. `/api/token` is a stub that records each POSTed token (`dead` is answered
refused) ; the WebSocket never connects. A second page over the same store stands for a restart.

### `paste then choose a code : the window stays on « Garder », the store holds the sealed token, the next start unlocks`

The whole happy path : paste once, choose a code, and the next start asks only for the code.

<details><summary>Checks, data, limits</summary>

- **Checks** — the token is POSTed once ; Paramètres stays open on `Garder ton accès dans ce navigateur` ; typing `48a29b13` leaves `482913` in the field ; after « Garder » the window closes and the store holds `kind: 'pin'`, `triesLeft: 5` ; a new page opens « Déverrouiller le studio », and typing `482913` alone POSTs the same token and closes it.
- **Data** — a fake token `sk-ant-oat01-` + 40 « a » + `-fake` ; one memory store for both pages.
- **Limits** — a new jsdom window over the same object, not a browser reload over IndexedDB ; fixed waits of 60–150 ms.
</details>

### `« Choisis un code » shows the digit just typed for a moment, then a dot ; the other code fields never show it`

Typing a code without seeing it is error-prone ; showing it whole is readable over a shoulder. As on a phone, only the last digit shows, briefly.

<details><summary>Checks, data, limits</summary>

- **Checks** — `4` shows `4` ; `48` shows a dot then `8` ; after 900 ms both are dots ; erasing a digit shows nothing ; a pasted `482913` shows five dots and `3` ; a digit typed in « Retape-le » and on the unlock screen (after a restart) shows a dot at once.
- **Data** — the pasted fake token, the « Choisis un code » field.
- **Limits** — the 800 ms delay is waited for with a real 900 ms pause, not a fake clock ; the « Code actuel » field of Paramètres › Token is not typed into.
</details>

### `codes that differ, or too short, are refused and nothing is stored`

A mistyped code must be caught before the token is sealed behind a code nobody knows.

<details><summary>Checks, data, limits</summary>

- **Checks** — `123` shows `Le code fait 6 chiffres` ; `123456` against `123457` shows `Les deux codes diffèrent` ; the store stays empty.
- **Data** — the pasted fake token, an empty store.
- **Limits** — the messages are matched as text in the line, their place on screen is not.
</details>

### `« Pas cette fois » keeps nothing and closes the window`

Refusing to keep the access must leave nothing in the browser.

<details><summary>Checks, data, limits</summary>

- **Checks** — after « Pas cette fois » the store is empty and Paramètres is closed.
- **Data** — the pasted fake token, an empty store.
- **Limits** — no earlier access existed : erasing an old one is the « Code oublié » test's.
</details>

### `the passphrase option : 4 words at least, then the unlock screen asks for the phrase`

The phrase must be a real choice : too short refused, then kept, and the next start asks for the
phrase, not a code.

<details><summary>Checks, data, limits</summary>

- **Checks** — the swap button turns the field into `type="password"` ; `trois mots seulement` shows `Au moins 4 mots` ; `cheval correct pile agrafe` twice stores `kind: 'phrase'` ; the next page says `Phrase oubliée ? Recolle ton accès.` and submitting the phrase POSTs the token.
- **Data** — inline phrases, the fake token.
- **Limits** — the phrase is set and submitted by script (`requestSubmit`), not typed key by key.
</details>

### `wrong code ×5 : the tries counted down on screen, then the access erased and the token window opened`

The person must see how many tries are left, and after the fifth wrong code be sent back to paste
the access again.

<details><summary>Checks, data, limits</summary>

- **Checks** — the messages read, in order, `Code faux. Encore 4 essais.`, `… 3 essais.`, `… 2 essais.`, `Code faux. Dernier essai.` ; then the unlock screen closes, Paramètres opens with `5 essais faux : ton accès a été effacé de ce navigateur. Recolle-le.`, the store is empty, the kept line is hidden and nothing reached the server.
- **Data** — a record sealing the token behind `482913` ; codes `000000` to `000004`.
- **Limits** — a fixed 100 ms wait per code ; the fifth message is never read, the window has closed.
</details>

### `Enter on top of the 6-digit auto-submit runs one check : one try spent ; the field is empty once closed`

Six digits submit by themselves ; pressing Enter as well must not spend a second try.

<details><summary>Checks, data, limits</summary>

- **Checks** — typing `000000` then submitting the form leaves `triesLeft: 4` and `Code faux. Encore 4 essais.` ; a half-typed `482` is cleared when the window closes.
- **Data** — the sealed record.
- **Limits** — the form is submitted by script, not by a real Enter key.
</details>

### `a wrong code after a reload still counts : the count lives with the record`

Reloading the page must not give back the tries already spent.

<details><summary>Checks, data, limits</summary>

- **Checks** — one wrong code on a page, another on a second page over the same store, shows `Code faux. Encore 3 essais.`.
- **Data** — one sealed store shared by two jsdom windows.
- **Limits** — the « reload » is a second window over the same object, not IndexedDB kept by a browser.
</details>

### `« Code oublié » : the token window ; a new token pasted replaces the old access, « Pas cette fois » erases it`

A forgotten code must lead to pasting the access again, saying the new one replaces the old.

<details><summary>Checks, data, limits</summary>

- **Checks** — the link closes the unlock screen and opens Paramètres ; pasting another token shows `Il remplace l’accès gardé avant` ; « Pas cette fois » empties the store ; only the new token was POSTed.
- **Data** — the sealed record ; a second fake token (`b` instead of `a`).
- **Limits** — « Garder » is not clicked here : that the new token really replaces the old record is not checked.
</details>

### `an access Claude no longer accepts is erased after unlocking, with the reason`

A kept token that has expired or been revoked must not be offered again at every start.

<details><summary>Checks, data, limits</summary>

- **Checks** — unlocking a record that seals `dead` POSTs `dead`, the stub answers refused, the store is emptied and Paramètres says `Claude n’accepte plus ton accès gardé`.
- **Data** — a record sealing the text `dead` behind `482913`.
- **Limits** — the refusal is the stub's fixed answer, the real server check is not run.
</details>

### `Paramètres › Token : the kept line, change the code (old one spends a try when wrong), forget`

Changing the code must ask for the old one (and count a wrong one), and « Oublier » must really
erase.

<details><summary>Checks, data, limits</summary>

- **Checks** — the server already holds the token : no unlock screen ; the kept line says `protégé par un code à 6 chiffres` ; « Changer le code » with old `111111` shows `Code faux. Encore 4 essais.`, with `482913` shows `Nouveau code enregistré` ; a fresh vault then opens with `135790` and refuses `482913` (`triesLeft: 4`) ; « Oublier » empties the store and the line says `il faudra recoller ton accès`.
- **Data** — the sealed record ; the stub answers `valid`.
- **Limits** — the new code is checked through a second vault on the store, not through the page.
</details>

### `the unlock screen never says « token »`

The unlock screen speaks of « ton accès », never of a token (a wording decided for the person using
the studio).

<details><summary>Checks, data, limits</summary>

- **Checks** — the text of `#unlock` does not match `/token/i`, before and after one wrong code.
- **Data** — the sealed record.
- **Limits** — one screen only ; hidden text is read too.
</details>

### `page-bridge.js names nothing of the vault ; page-guard.mjs still refuses /api/token (its behaviour : test/page-guard.test.mjs)`

A plan page must have no way to reach the vault or the token route.

<details><summary>Checks, data, limits</summary>

- **Checks** — the text of `web/page-bridge.js` has no `vault`, `unlock` nor `indexedDB` ; the text of `server/page-guard.mjs` holds `path === '/api/token'`.
- **Data** — the two source files.
- **Limits** — a search in the source, nothing runs ; the name points at `test/page-guard.test.mjs`, which now lives in `test/pages/`.
</details>

### `Paramètres › Token with an access kept : the kept line first, the paste steps folded behind « Coller un nouveau token »`

With an access kept, the tab still led with « Colle ton token… pour commencer » and the paste field above the kept line.

<details><summary>Checks, data, limits</summary>

- **Checks** — with a sealed access and the server holding it, the badge opens the tab : `#keep` is the section's first child and shown, `#token-paste` hidden, a `paste` button « Coller un nouveau token » ; its click shows the steps, removes itself and focuses the field ; a new token pasted folds the steps and offers to keep it (« Il remplace l'accès gardé avant ») ; closed and reopened, folded again ; one POST, the new token.
- **Data** — the memory store sealed with code 482913 ; the server answers `valid`.
- **Limits** — jsdom : the look of the order is for a capture.
</details>

### `no access kept, or « Code oublié » : the paste steps shown, no « Coller un nouveau token »`

Folding the paste steps must never hide them from someone who has nothing kept, or who forgot the code.

<details><summary>Checks, data, limits</summary>

- **Checks** — no access : `#keep` hidden, `#token-paste` shown ; an access kept then « Code oublié ? » : the steps shown and no `paste` button.
- **Data** — an empty store, then one sealed with 482913.
- **Limits** — the erased-access path takes the same `askToken`, tried by the « wrong code ×5 » test.
</details>
