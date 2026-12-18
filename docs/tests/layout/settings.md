> Français : [settings.fr.md](settings.fr.md)

# `test/layout/settings.test.mjs`

Paramètres : the token window, Raccourcis, Notifications, and how they are reached. Chapter : [README.md](README.md)

## `test/layout/settings.test.mjs`

Screen in jsdom : the real `index.html` with the page's `shortcuts.js` and `settings.js`, and `copy.js` with `app.js` unless a test leaves them out ; `fetch` answers `/api/token` only, the WebSocket is a stand-in, `dialog.close()` a small shim.

### `token : no token on load opens Paramètres › Token ; « Plus tard » closes ; the badge reopens it on Token`

Without a token the studio cannot talk to Claude : the person must land on the place to paste it, and find it again.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/api/token` answering `absent` : `#settings` open on the `token` tab alone, title `Paramètres`, badge `Pas de token` ; « Plus tard » closes ; from Raccourcis, the badge reopens on `token` with the focus in `#token-input`.
- **Data** — the stubbed `/api/token`.
- **Limits** — « open » is the attribute (jsdom has no modal dialog) ; the check runs after one 10 ms tick.
</details>

### `token : a valid token does not open it on load`

A window popping at every load over a working studio would be in the way.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/api/token` answering `valid` : the dialog is not open.
- **Data** — a valid token dated now.
- **Limits** — a single negative check after one tick : had the answer come later, the test would pass whatever the code does.
</details>

### `header : Aide and Paramètres as icons with their name ; both in the narrow menu ; no « Lancer / mettre à jour » in the menu`

Aide and Paramètres must stay reachable on every width, and their icons must still carry a name for screen readers.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `#launch-open`, no menu entry holding `Lancer` ; the wide header holds two icon buttons labelled `Aide` and `Paramètres` (an `svg`, no text, `title` = label), after `exports` and before `token-badge` ; the narrow menu lists `Aide`, `Paramètres` ; its Paramètres opens the dialog on `token`.
- **Data** — the page without `app.js`.
- **Limits** — no stylesheet loaded : which entries really show at each width is not seen ; order is DOM order.
</details>

### `notifications : the switch lives in Paramètres › Notifications ; the Exports popover links to it`

The notifications switch must be found where the Exports popover sends people.

<details><summary>Checks, data, limits</summary>

- **Checks** — `#notify-switch` sits in the `notify` tab panel, not in `#exports-pop` ; `#exports-notify` closes the popover and opens Paramètres on `notify` alone.
- **Data** — the page without `app.js`, the popover shown by the test.
- **Limits** — the switch's place only ; that it works is `notify.test.mjs`.
</details>

### `raccourcis : every action listed with its key and scope ; history keys read-only`

The Raccourcis list is the only place to learn the keys : it must hold every one, and not offer to change the browser's.

<details><summary>Checks, data, limits</summary>

- **Checks** — the rows' ids are `SHORTCUTS`'s, in order ; `search` shows `/`, `second-next` `Maj + →` ; `play-pause`'s scope reads `Aperçu ouvert` ; the `back` row has no button and shows `Alt + ←` ; `gallery`'s « Par défaut » is disabled.
- **Data** — `SHORTCUTS` from `web/shortcuts.js`, the list the page uses.
- **Limits** — one scope cell compared ; other rows' labels are not.
</details>

### `raccourcis : click, press the new key : taken, stored, shown ; « Par défaut » puts it back`

Changing a key must take on the first press and survive a reload, or the person cannot rely on it.

<details><summary>Checks, data, limits</summary>

- **Checks** — clicking `gallery`'s key shows `Appuie sur une touche` (`aria-pressed="true"`) ; Shift alone is swallowed and waits ; Alt+G (key `©`, code `KeyG`) shows `Alt + G`, stores `{ gallery: 'Alt+G' }` and `keyFor('gallery')` is `Alt+G` ; « Par défaut » gives `G` and stores `{}`.
- **Data** — synthetic key events, empty storage.
- **Limits** — that Alt+G then runs the action is `shortcuts.test.mjs`.
</details>

### `raccourcis : a key already held is refused, naming the action that holds it ; « Échanger » swaps the two`

A key given twice would make one action unreachable ; the person must know which one and be offered the swap.

<details><summary>Checks, data, limits</summary>

- **Checks** — `g` for `files` shows exactly `G est déjà pris par « Galerie ». Choisis une autre touche, ou échange : « Galerie » prendra F. Échanger` as an alert, `files` stays `F` ; « Échanger » gives `files` `G`, `gallery` `F`, focus on `files`' key ; Alt+← shows `Alt + ← est réservé à « Précédent » (la navigation du navigateur) : choisis une autre touche.` with no swap button.
- **Data** — key events from the test's `press()`.
- **Limits** — the swap is read from the two labels, not from storage.
</details>

### `raccourcis : Échap cancels the wait, the dialog stays ; « Tout remettre par défaut »`

Escape must cancel the key wait only, not close Paramètres ; one button must undo every change.

<details><summary>Checks, data, limits</summary>

- **Checks** — Escape during the wait : `videos` back to `V`, not pressed, dialog open ; after `videos` B and `pages` J, « Tout remettre par défaut » gives `V`, `P` and stores `{}`.
- **Data** — key events, empty storage.
- **Limits** — storage is read after the reset only, not after Escape.
</details>

### `keys : « , » opens Paramètres, « ? » its Raccourcis ; ← → move between tabs`

Keyboard users reach Paramètres and the list of keys without the mouse.

<details><summary>Checks, data, limits</summary>

- **Checks** — `,` is swallowed and opens on `token` ; `?` opens on `shortcuts` ; → on the tab list goes `notify`, `storage`, `token` (wraps), ← back to `storage`.
- **Data** — key events on the body and on the tab list.
- **Limits** — tab names only, not the panels' content.
</details>
