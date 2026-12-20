> Français : [layout-views.fr.md](layout-views.fr.md)

# `test/layout/layout-views.test.mjs`

The side panel's views, as the page itself runs them. Chapter : [README.md](README.md)

## `test/layout/layout-views.test.mjs`

Screen in jsdom : the real `index.html` with `style.css`, `layout.css`, `pages.css` inlined, and the page's `copy.js`, `app.js`, `tabs.js`, `pages.js`, `layout.js` (`terminal.js` in one test) ; a 1024 px window, so the wide rules apply ; `fetch` answers `/api/pages` (two pages) and `/api/animations` (three), the WebSocket and Aperçu are stand-ins.

### `« En grand » : the panel over the whole width, rail and chat hidden, header kept ; back beside`

Without it, « En grand » could hide the header or forget to give the chat back when the panel closes.

<details><summary>Checks, data, limits</summary>

- **Checks** — `data-panel` goes `closed` → `beside` → `wide` ; the button's label turns from `Afficher en grand` to `Revenir à côté du chat` ; `.rail`, `.chat`, `.splitter` get `display: none`, `header.top` and `#side-panel` do not ; `anim-studio.panelMode` is `wide`, kept across every view and Escape ; closing shows the chat, reopening is `wide` again, the button puts back `beside`.
- **Data** — the page's own stylesheets ; `matchMedia` answering « not narrow ».
- **Limits** — « hidden » is the computed `display` from the cascade : a panel pushed off screen or a zero-size box passes.
</details>

### `« En grand » remembered : a fresh load opens the panel full width`

Someone who works full width would otherwise have to click « En grand » again after every reload.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `anim-studio.panelMode = 'wide'` stored before load, opening Aperçu gives `data-panel="wide"` and the chat `display: none`.
- **Data** — the stored value, the same stand-ins.
- **Limits** — only Aperçu is opened after the load ; whether the stored value is rewritten is not checked.
</details>

### `« Ouvrir à côté » on a chat card leaves « En grand » : the session on the left, the view on the right`

Kev, testing 0.2.0 : « Ouvrir à côté » means the session on the left and the view on the right — a remembered « En grand » must not hide the chat again.

<details><summary>Checks, data, limits</summary>

- **Checks** — for an animation, a page and a plan card, each time after « En grand » was set and the
  panel closed : the card's button opens the panel `beside`, the chat shows, `panelMode` is stored
  as `beside`.
- **Data** — `panelMode` = `wide` in localStorage at load ; three fake cards.
- **Limits** — the cards come from `resultCard()` directly, not from a chat message.
</details>

### `« En grand » on a narrow window : no button, the sheet as before`

On a phone-sized window a full-width mode makes no sense : the button must disappear, whatever was stored.

<details><summary>Checks, data, limits</summary>

- **Checks** — `#panel-wide` is `hidden` and `data-panel` is `beside` though the stored mode is `wide`.
- **Data** — `matchMedia` always answering `matches: true`.
- **Limits** — a constant stub, not a resize : a window narrowed while the panel is open is not tried.
</details>

### `page tabs : one per page named by its title, kept alive, a reload each, closed by ×`

A plan page reloaded at every tab switch would lose what the person typed in it.

<details><summary>Checks, data, limits</summary>

- **Checks** — opening `notes`, `sources`, `notes` gives two tabs `Carnet de notes`, `Sources` ; the frame's `src` is `http://127.0.0.1:26301/pages/notes/` with `sandbox` `allow-scripts allow-same-origin allow-forms allow-downloads` ; switching away and back keeps the same frame (still connected, same `contentWindow`, no `load`) ; the reload button writes the `src` again ; × removes the frame and shows `sources`.
- **Data** — two pages in the file (`notes`, `sources`) served by the stubbed `/api/pages`.
- **Limits** — jsdom does not load the frame, so « not reloaded » rests on the `contentWindow` identity ; the sandbox string is compared, not how the page behaves inside it.
</details>

### `page tabs : no cap — ten pages, ten tabs, each with its frame`

A hidden cap would silently refuse the eleventh page someone opens.

<details><summary>Checks, data, limits</summary>

- **Checks** — `p1` … `p10` opened : `openPages()` lists the ten, ten `iframe.page-frame`, the current page `p10`.
- **Data** — ten invented names, none in the pages list.
- **Limits** — counts only : no tab label, no frame address.
</details>

### `header « Pages » : a menu of the pages by title + « Toutes les pages »`

The header's « Pages » menu is the short way to a page ; it must list them by title and close properly.

<details><summary>Checks, data, limits</summary>

- **Checks** — the toggle opens `#pages-pop` (`aria-expanded="true"`) ; the items read `Carnet de notes`, `Sources` ; a click opens that page, closes the menu and marks the toggle `aria-current="true"` ; `#pages-all` selects the Pages tab ; a click on the chat closes the menu.
- **Data** — the two pages through the stubbed `/api/pages`.
- **Limits** — the test waits one tick for the page's own fetch, not for the list ; any click handler that closes the menu passes the outside-click check.
</details>

### `folded rail : only « › » and « + », no session list`

The folded rail must free the width : a session list still showing there would eat the space it is meant to give.

<details><summary>Checks, data, limits</summary>

- **Checks** — after `#rail-collapse` : `data-rail="collapsed"`, `#session-list` not shown, `#rail-collapse` and `#new-session` shown, the « + » label `display: none` ; opening the gallery keeps it folded, closing the panel shows the list again.
- **Data** — one session `<li>` written into the list.
- **Limits** — computed `display` only ; folding through the panel is tried with the gallery alone.
</details>

### `every tab has a × (out of the Tab order : Suppr closes the focused tab) ; closing the active one shows its right neighbour, else its left ; the last closes the panel ; middle-click too`

Closing tabs is constant work : a wrong neighbour after a close, or a × in the Tab order, makes the panel tiring to use.

<details><summary>Checks, data, limits</summary>

- **Checks** — labels `Galerie`, `work`, `Vidéos`, `Terminal`, `Pages`, `Terminal 2` ; every `.tab-close` is a button with `tabIndex -1` and a label `Fermer l'onglet …`, the terminal's titled `Fermer (arrête ce terminal)` ; closing the active last tab shows `pages`, the active middle one its right neighbour, an inactive one moves nothing ; a middle-click closes ; closing everything hides `#side-panel` ; the Galerie menu brings it back.
- **Data** — tabs opened with `openPanel` ; no `terminal.js`, so the terminal tab is only its header.
- **Limits** — only a few × are clicked ; the middle-click is a dispatched `auxclick`, not a real pointer.
</details>

### `keyboard in the tab row : one Tab stop (the tab shown), ← → Début Fin move along, Entrée shows, Suppr closes`

Someone working at the keyboard must reach, move along and close tabs without the mouse.

<details><summary>Checks, data, limits</summary>

- **Checks** — only the shown tab has `tabIndex 0` ; → from the last wraps to `Galerie` without changing the selected tab ; Fin, ←, Début move the focus ; a click selects `work` ; Suppr closes the focused tab and focuses its neighbour ; Alt+← on a tab is not prevented.
- **Data** — synthetic `KeyboardEvent`s on the focused tab.
- **Limits** — Entrée is played as `click()`, not as a key ; Alt+← only checks it is not swallowed.
</details>

### `keyboard in the tab row and a terminal : Suppr or Entrée onto a terminal keeps the focus on the row ; a mouse click gives it to the terminal`

Without it, a key meant for the tab row could land in a running shell.

<details><summary>Checks, data, limits</summary>

- **Checks** — opening the terminal focuses `.xterm-helper-textarea` ; Suppr or a keyboard click (`detail: 0`) onto the Terminal tab leave the focus on the row ; a mouse click (`detail: 1`) gives it to the terminal ; `#term-stop` adds one reset.
- **Data** — the real `terminal.js` with stand-ins for xterm's `Terminal`, `FitAddon`, `ResizeObserver`.
- **Limits** — « mouse » is read from `detail` ; no WebSocket nor shell behind the terminal.
</details>

### `tab row cut : the cut edge says so (tabs.css fades it), none when everything shows`

When there are more tabs than room, the person must see that some are hidden on one side.

<details><summary>Checks, data, limits</summary>

- **Checks** — `data-cut` is `''`, `end`, `start end`, `start` for scroll positions (0, 400, 400), (0, 400, 900), (200, 400, 900), (500, 400, 900) ; `tabs.css` holds a `mask-image` rule for each value.
- **Data** — `scrollLeft`, `clientWidth`, `scrollWidth` set by hand, then a `scroll` event.
- **Limits** — the CSS is matched as text : that the fade is drawn, and where, is not seen.
</details>

### `« + » : the search field focused ; animations recent first then pages, the open ones marked ; ↑ ↓ Enter opens ; Escape closes ; then a new tab of each view`

« + » is how a new tab is opened : the list must be in a useful order and work from the keyboard.

<details><summary>Checks, data, limits</summary>

- **Checks** — the picker opens with the focus in `#tabs-search` ; rows read `titre-nitrites (ouvert)`, `echelle-nitrites`, `logo-intro`, `Carnet de notes`, `Sources`, `Galerie`, `Fichiers`, `Vidéos`, `Nouveau terminal`, `Pages` ; `NITR` keeps the two nitrites first ; ↓ then Entrée opens `echelle-nitrites` ; Escape gives the focus back to `#tabs-add` ; two « Nouveau terminal » give `Terminal`, `Terminal 2` ; a page tab gets its title.
- **Data** — three animations dated 1 min, 1 h, 2 h ago ; the two pages.
- **Limits** — the filter checks the first two rows only ; the query has no accent, so ignoring accents is not tried.
</details>

### `« ⌄ » : every open tab, the active one marked, each with its × ; a click shows it`

When the row is cut, « ⌄ » is the only full list of tabs.

<details><summary>Checks, data, limits</summary>

- **Checks** — head `Onglets ouverts (3)` ; rows `Galerie`, `Terminal`, `Fichiers · work`, the third `aria-current="true"` ; a × removes its row and keeps the list open ; a click on a row closes the list and shows that tab.
- **Data** — a terminal and a Fichiers tab opened.
- **Limits** — one × clicked out of three.
</details>

### `a reload : the open tabs and the active one come back (this browser's localStorage) ; nothing saved, Galerie alone`

A reload must not throw away the tabs someone arranged.

<details><summary>Checks, data, limits</summary>

- **Checks** — with nothing saved, one Galerie tab ; after files, `logo-intro`, a terminal : a new page gets kinds `gallery`, `files`, `animation`, `terminal`, active `logo-intro` with `aria-selected="true"`.
- **Data** — the first window's `anim-studio.tabs` string copied into the second window.
- **Limits** — storage is a string copied between two jsdom windows : blocked storage or an old format is not tried here.
</details>

### `tab row cut : what still shows of the tab cut at each edge is hidden whole, the fade after it (« lls × » past a fixed fade, then a lone « × » inside a fade as wide as it)`

At 900 px the tab row showed « lls × », the end of a cut tab, past its fixed 1.5rem fade ; then, at 900 and 1440 px, a lone « × » half-faded, since the fade ended exactly where that × did.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the row at x 100–400 and tabs placed by hand, `--cut-start` is `50px` and `--cut-end` `30px` (what still shows of each cut tab), `data-cut` is `start end`, « +2 » ; the three masks of tabs.css are transparent up to `--cut-start` / `--cut-end` and opaque from `max(--cut-*, --fade)` (the old « fade ending at `--cut-*` » rule fails it).
- **Data** — stubbed `getBoundingClientRect` and scroll sizes on the real row.
- **Limits** — jsdom draws nothing : that the mask hides those pixels is for the browser suite `layout` (narrow captures).
</details>
