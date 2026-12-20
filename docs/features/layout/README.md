> Français : [README.fr.md](README.fr.md)

# The frame (`layout`)

![The header menu and the keys open tabs in the side panel ; the panel tells the views which tab is shown and the router where the page is, and saves the tabs in the browser ; Paramètres keeps the keys and switches the desktop notifications on or off](schema.png)

The frame holds everything else : the chat on the left, a side panel of tabs on the right, the
header menu, the keys. Every place has its own address, so Back, Forward, a reload or a bookmark
come back to it. Paramètres changes the keys and the desktop notifications.

## How it fits

The picture is not one sequence : each piece tells the others what changed.

- **Header and keys** — the menu (« Galerie », « Vidéos », « Fichiers », « Pages », « Skills »,
  « Terminal »), ← → (Back, Forward ; a right-click or a long press lists « Étapes
  précédentes » or « Étapes suivantes »), and one key per action outside text fields : `N` new session, `C` write,
  `G` `F` `V` `P` the views, `E` panel wide, `X` close the panel, `W` close the tab, `/` search,
  `H` Aide, `,` Paramètres, `?` the keys ; `Alt+↓` / `Alt+↑` the next or previous tab ; Aperçu has its own (`preview`).
- **Side panel** — hidden until a tab opens. One tab per animation, page or file ; Galerie,
  Fichiers, Vidéos, Pages, Skills, Terminal as many as you like. « + » opens one (search, recent
  animations first), « Tous les onglets » lists them, « Afficher en grand » gives it the whole
  width (a chat card's « Ouvrir à côté » leaves it : chat left, view right), the splitter sets its width (25 to 75 %). An open panel folds the rail ; closing it gives the rail back as you left it. Below 820 px the
  panel covers the window, « ‹ Chat » closes it.
- **The views** — the panel tells the shown view `anim:tab` ; each view (Aperçu, Fichiers…)
  builds itself and keeps its own state in its tab.
- **Address and steps** — each change of place is one step in the browser's history, with its
  address (`/galerie`, `/animation/<nom>`, `/fichiers/…`, `/session/<id>`, `?grand`). Back
  reopens a closed tab ; a closed terminal is skipped. Alt+← and Alt+→ are kept for this.
- **Storage** — the tabs and their state, the panel's width and mode, the rail, the keys and the
  notifications switch stay in the browser ; the steps last as long as the browser tab.
- **Paramètres** — « Token » (`token-pin`), « Raccourcis » (click a key, press the new one ; a
  key taken offers « Échanger » ; « Tout remettre par défaut »), « Notifications ».
- **Desktop notifications** — on by default, asked at the first « Exporter » or the first
  message : when Claude has finished while the window is not in front (« Animation prête : <titre> »,
  « Plan prêt : <titre> », or « Claude a fini »), and when an export ends.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The panel and its tabs | the page | the tab row, « + », « Tous les onglets », the splitter, « Afficher en grand » |
| The router | the page | addresses, steps, Back / Forward, scroll and selected card restored |
| The keys | the page | the list of actions, their default and your own keys, the guards |
| Paramètres | the page, a dialog | « Raccourcis », « Notifications » (and « Token ») |
| The notifications | the page | the browser's `Notification`, when the window is not in front |

### The data

All in the browser : no server keeps anything of the frame. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `web/layout.js` — `openKind()`, `showPanel()` / `closePanel()`, `changed()` (sends
  `anim:moved`), `openAnimation()`, `openPage()`, `resultCard()` (the chat's cards), the splitter.
- `web/tabs.js` — `createTabs()` (open, close, steps, `record()`, `go()`), the row, the « + » and
  « Tous les onglets » lists. `web/tabs.css` — their look.
- `web/router.js` — `parse()` / `format()` of an address, `record()`, `settle()` on `popstate`,
  `move()` (Back / Forward), the steps list.
- `web/shortcuts.js` — the actions and their keys, `keyOf()`, `assign()`, `swap()`, `reset()`,
  `dispatch()`.
- `web/settings.js` — the Paramètres dialog and « Raccourcis ». `web/settings.css` — its look.
- `web/notify.js` — `notify()`, `turnTitle()`, the switch.
- `web/layout.css` — the page's grid, the narrow window.
- Outside the feature : the views' modules (`web/preview.js`, `web/files.js`…), the page
  addresses answered with `index.html` in `server/server.mjs`.

### Formats

- The storage keys and the history entries : [DATA.md](DATA.md).
- A key : `Ctrl`, `Meta`, `Alt`, `Shift` and the key, joined by `+` (`Shift+E`, `Alt+ArrowLeft`).

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/layout/](../../tests/layout/README.md)
- `test/layout/tabs.test.mjs` — open rules, numbering, close, reload, steps and closed tabs.
- `test/layout/router.test.mjs` — every address both ways, one step per move, Back / Forward,
  reload, Alt+← / Alt+→, the steps list.
- `test/layout/layout-views.test.mjs` — « Afficher en grand », the tab row and its keys, « + »,
  « Tous les onglets », reload.
- `test/layout/shortcuts.test.mjs`, `settings.test.mjs` — the keys, conflicts, « Échanger »,
  storage, guards ; Paramètres.
- `test/layout/notify.test.mjs` — on by default, asked once, the end-of-turn notification.
- Not tested : the splitter and its width, the narrow window's drawer, `Alt+↑` /
  `Alt+↓`, the long press on ← →.

### Invariants

- No key fires while you type in a field, nor while a dialog is open.
- Two actions never share a key ; Alt+← and Alt+→ cannot be taken.
- The same place twice is one step ; a new step drops the steps ahead.
- No notification while the window is in front, or while a sub-agent still works in the shown session.

</details>
