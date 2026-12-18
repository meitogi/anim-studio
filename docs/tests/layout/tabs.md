> Français : [tabs.fr.md](tabs.fr.md)

# `test/layout/tabs.test.mjs`

The side panel's tabs as state, and the panel's steps behind Back / Forward. Chapter : [README.md](README.md)

## `test/layout/tabs.test.mjs`

Unit : `createTabs`, `longTitle`, `viewOf` and `ago` imported from `web/tabs.js` in Node, no DOM ; a small `panel()` helper records a step at each move, as the page does.

### `open : a new tab each time for Galerie, Fichiers, Vidéos, Pages, Terminal ; an animation, a page, a file focus the tab they have`

Opening an animation already open must go to its tab, not stack a duplicate ; a view like Galerie may have several.

<details><summary>Checks, data, limits</summary>

- **Checks** — titles `Galerie`, `molecule-3d`, `Terminal`, `Terminal 2`, `work`, `uploads`, `Galerie` ; the same animation, page `quiz` or editor key returns the same tab object and activates it, `claude:CLAUDE.md` gets another ; `viewOf` gives `preview`, `page:quiz`, `terminal` ; `longTitle` gives `Fichiers · uploads` ; `latest('gallery')` follows the last activated.
- **Data** — literal keys and titles.
- **Limits** — the tabs' state fields are not checked here.
</details>

### `Terminal numbering : the first name no open terminal has`

Two terminals with the same name could not be told apart, and numbers should not climb forever.

<details><summary>Checks, data, limits</summary>

- **Checks** — `Terminal`, `Terminal 2` ; the first closed, a new one is `Terminal` ; one more is `Terminal 3`.
- **Data** — in-memory tabs.
- **Limits** — terminals only ; numbering after a reload is not tried.
</details>

### `close : the active tab gives way to its right neighbour, else its left ; another closes without moving ; the last leaves none`

After a close, the panel must show a sensible neighbour, never a random tab.

<details><summary>Checks, data, limits</summary>

- **Checks** — closing active `files` shows `videos` (right) ; closing active `pages`, the last, shows `videos` (left) ; closing an inactive tab keeps `videos` ; the last close leaves `null` and `[]` ; `close('t99')` is `null`.
- **Data** — four tabs.
- **Limits** — one unknown id as the only error case.
</details>

### `reload : the open tabs and the active one come back ; a terminal comes back fresh, its title kept`

A reload keeps the animation at its second and its background ; a terminal cannot come back, so it restarts empty.

<details><summary>Checks, data, limits</summary>

- **Checks** — after a JSON round trip : titles `Galerie`, `exemple`, `Terminal`, `videos`, the animation active with its state `{ t: 1.5, paused: true, background: 'black' }`, the terminal's state `{}`, the Fichiers place `{ root: 'work', path: 'videos', kind: 'dir' }` ; a new tab gets a fresh id ; junk (`null`, `{ id: 3 }`, an unknown kind) gives an empty list.
- **Data** — `saved()` through `JSON.stringify` / `JSON.parse`, a junk object.
- **Limits** — no valid tab mixed with junk : partial recovery is not shown.
</details>

### `steps : tab opened, switched, closed, a Fichiers folder, en grand, the panel closed ; the same place twice is one step`

Back must count what the person sees as a move — and only that.

<details><summary>Checks, data, limits</summary>

- **Checks** — the same place twice is no step ; after the moves `cur()` is 7, `steps(-1)` lists `Galerie`, `Fichiers · uploads` ×3, `Fichiers · work`, `molecule-3d`, `Galerie`, nearest first ; `steps(-1, 3)` has 3 ; nothing forward ; `step(1)` is the animation.
- **Data** — the `panel()` helper ; the Fichiers folder and title set by the test, as `files.js` does.
- **Limits** — `record` is called by the helper, not by the page ; « en grand » shows with the same title as the step before.
</details>

### `Back to a closed tab reopens it at its former position, with its last state ; Forward after it`

A tab closed by mistake comes back where it was, at the same second, by pressing Back.

<details><summary>Checks, data, limits</summary>

- **Checks** — closing `molecule-3d` is no step ; `steps(-1)` gives `molecule-3d` (closed) then `Galerie` ; `go(1)` reopens it between Galerie and Terminal, active, state `{ t: 2.5, background: 'green' }` ; `go(2)` shows the terminal.
- **Data** — in-memory tabs, the `panel()` helper.
- **Limits** — a reopen after a reload is not tried.
</details>

### `a closed terminal : its step is skipped both ways, and not listed`

A closed terminal's shell is gone : Back must not offer to reopen it.

<details><summary>Checks, data, limits</summary>

- **Checks** — after the terminal is closed : `target(-1)` skips to 0, `steps(-1)` is only `Galerie` ; `go(1)` answers `dead: true` and the terminal does not come back ; Forward skips it to the Fichiers step.
- **Data** — in-memory tabs, the `panel()` helper.
- **Limits** — the browser's own Back is simulated by calling `go` ; no message to the person is checked.
</details>

### `a session change is no step : the place has no session in it`

Switching conversation must not fill Back with steps that change nothing in the panel.

<details><summary>Checks, data, limits</summary>

- **Checks** — a second `move()` on the same place returns `false`, `cur()` unchanged, no step before.
- **Data** — in-memory tabs, the `panel()` helper.
- **Limits** — the helper never passes a session : the test cannot fail if a session were made part of the place.
</details>

### `a new step after going back drops the ones ahead ; seat puts a reloaded entry at its index`

Back then a new move must behave as in a browser ; after a reload Back must still go somewhere.

<details><summary>Checks, data, limits</summary>

- **Checks** — back to 0 then a new tab : `cur()` 1, nothing forward ; a reload seated at entry 4 : `cur()` 4, Back to 3, no listed steps ; with the saved journal : `cur()` 1, Back to 0.
- **Data** — `journal()` through a JSON round trip, not `sessionStorage`.
- **Limits** — the meaning of `seat(4, true, false)`'s booleans is not shown ; the storage path itself is not run.
</details>

### `ago : minutes, hours, hier, a weekday, then a date`

The « + » list says how old each animation is, in words a person reads at a glance.

<details><summary>Checks, data, limits</summary>

- **Checks** — from a fixed now : 5 min → `5 min`, 3 h → `3 h`, 30 h → `hier`, 3 days → a word ending in `.`, 30 days → digits then a word.
- **Data** — timestamps from `Date.UTC(2026, 11, 9, 12)`.
- **Limits** — the last two check a shape, not the weekday or the date ; the runtime's locale is not pinned.
</details>
