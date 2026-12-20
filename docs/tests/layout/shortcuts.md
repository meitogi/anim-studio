> Français : [shortcuts.fr.md](shortcuts.fr.md)

# `test/layout/shortcuts.test.mjs`

The keyboard shortcuts : the registry, its storage, and the dispatcher in the page. Chapter : [README.md](README.md)

## `test/layout/shortcuts.test.mjs`

Unit, then screen in jsdom : `web/shortcuts.js` imported in Node (the key reader, the defaults, assign, swap, reset, storage), then its dispatcher run against the real `index.html` with `tabs.js`, the test recording which buttons were clicked and which `anim:shortcut` events went out ; the last test loads `web/preview.js` for Aperçu's keys.

### `keyOf : modifiers first, Shift only for letters and named keys, Alt reads the physical key`

On a Mac, Alt+G types `©` : without reading the physical key, an Alt shortcut could never be recognised.

<details><summary>Checks, data, limits</summary>

- **Checks** — `n` → `N`, Shift+E → `Shift+E`, space → `Space`, Shift+? → `?`, Shift+/ → `/`, `Shift+ArrowLeft`, `Alt+ArrowLeft`, `˜` with Alt and code `KeyN` → `Alt+N`, `Ctrl+K`, Shift alone → `''` ; `keyLabel` gives `Maj + ←` and `Espace`.
- **Data** — plain event-like objects.
- **Limits** — no Meta, no Ctrl+Shift ; one Alt symbol tried.
</details>

### `defaults : every action once, a French label, a known scope, no key twice`

Two actions on one default key would leave one of them dead from the first launch.

<details><summary>Checks, data, limits</summary>

- **Checks** — every entry of `SHORTCUTS` has a label starting with a capital, a scope among `page`, `preview`, `stage`, and a key no earlier entry uses ; the 21 expected ids are there ; `search` `/`, `shortcuts` `?`, `play-pause` `Space`, `frame-next` `ArrowRight`, `second-next` `Shift+ArrowRight` ; `back` is fixed.
- **Data** — `SHORTCUTS`.
- **Limits** — the label check reads the first letter only ; an extra action would not be noticed.
</details>

### `assign : a free key is taken and stored ; a held one refused with its holder ; fixed ones never change`

The registry is what Raccourcis relies on : it must refuse a taken key and keep the browser's own.

<details><summary>Checks, data, limits</summary>

- **Checks** — `assign('gallery', 'Alt+G')` is `{ ok: true }`, stored `{ gallery: 'Alt+G' }` ; `Alt+G` for `files` is refused with `conflict` `gallery` / `Galerie`, `files` stays `F` ; `Alt+ArrowLeft` is held by `back` ; `back` cannot be changed ; a new registry on the same storage reads `Alt+G` and `G`, `files` marked custom.
- **Data** — `memory()`, a storage in a plain object.
- **Limits** — the refusal on `back` checks `ok: false` only.
</details>

### `swap : the key goes to the action asking, the one holding it takes its old key ; never a fixed one`

The swap offered by Raccourcis must exchange the two keys, never leave one action without a key.

<details><summary>Checks, data, limits</summary>

- **Checks** — `swap('gallery', 'F')` : `gallery` `F`, `files` `G`, stored `{ gallery: 'F', files: 'G' }` ; swapping back stores `{}` ; a free key is a plain assign ; a swap onto `Alt+ArrowLeft` is refused (`back`), both keys unchanged.
- **Data** — `memory()`.
- **Limits** — storage not re-read after the refusal.
</details>

### `reset : one line back to its default (refused while another holds it), then all`

« Par défaut » must not silently take a key now used by another action.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `files` on `G`, `reset('gallery')` is refused naming `files` ; once `files` moves to `Alt+F`, the reset works and stores only `{ files: 'Alt+F' }` ; `resetAll()` stores `'{}'`.
- **Data** — `memory()`.
- **Limits** — storage not checked after the refusal.
</details>

### `storage : unreadable, corrupt or stale entries fall back to the defaults`

A broken saved value must not leave the studio without keys.

<details><summary>Checks, data, limits</summary>

- **Checks** — a storage that throws : `gallery` is `G` and assigning still works ; `'{oops'` : `G` ; `{"gone":"Q","back":"B","gallery":7}` : `back` stays `Alt+ArrowLeft`, `gallery` stays `G`.
- **Data** — a throwing storage, a corrupt and a stale string.
- **Limits** — no valid entry mixed with the junk : that good entries survive is not shown.
</details>

### `dispatch : a key runs its action and is consumed ; an unknown key goes through`

The single letters are the studio's quick moves ; an unknown key or Ctrl+letter must stay the browser's.

<details><summary>Checks, data, limits</summary>

- **Checks** — `g`, `F`, `v`, `p`, `n` are swallowed and click `gallery`, `files`, `videos`, `pages-all`, `new-session` in that order ; `c` puts the focus in `#prompt` ; `q` and Ctrl+G go through.
- **Data** — the real `index.html` ; the test's own click listeners on the menu buttons.
- **Limits** — records that a button was clicked, not that a panel opened.
</details>

### `dispatch : ignored while typing in a field, a textarea or a select ; Space on a button stays a click`

Typing « g » in the prompt box must write a g, not open the gallery.

<details><summary>Checks, data, limits</summary>

- **Checks** — `g` and `/` in `#prompt`, `g` on `#gallery-sort`, `n` in `#token-input` all go through ; nothing clicked ; then, on a registry with a Space and an Enter action, Space and Enter on a `<button>`, `<a>`, `<summary>` and `<select>` run nothing (the browser's click) while on a `<div>` both run.
- **Data** — the real `index.html`, events sent to the fields.
- **Limits** — the Space case runs on a small standalone registry, not on the page's own buttons ; the page's `#preview-replay` is in the « panel keys need the panel » dispatch test below.
</details>

### `` dispatch : an action marked `typing` works in a field ``

Some keys (sending with Ctrl+Entrée) are meant to work from inside the text box.

<details><summary>Checks, data, limits</summary>

- **Checks** — a registry of one action `Ctrl+Enter`, `typing: true` : from a textarea it runs once and the event is swallowed.
- **Data** — `createShortcuts({ list })`, a textarea in its own jsdom window, the target forced.
- **Limits** — the target is set by hand, not by focus.
</details>

### `dispatch : nothing while a dialog is open ; a re-assigned key moves the action`

A key changed in Raccourcis must work at once, and keys must not act behind an open dialog.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `{ gallery: 'Alt+G' }` stored : `g` goes through, Alt+G opens the gallery ; with `#settings` open, `v` does nothing.
- **Data** — the stored value set before load.
- **Limits** — « open » is the `open` attribute, not a modal dialog.
</details>

### `dispatch : the panel keys need the panel ; Aperçu keys need Aperçu, the arrows its stage`

Space and the arrows mean scrolling elsewhere : they must act on the animation only when Aperçu is there.

<details><summary>Checks, data, limits</summary>

- **Checks** — panel hidden : `e`, `x`, Space go through ; panel shown : `e`, `x` act ; with an animation open, Space on `#preview-replay` stays the button's, on the page it plays ; `r`, Shift+E act ; → acts only with `#preview-stage` focused ; sent : `panel-wide`, `panel-close`, `preview:play-pause`, `preview:replay`, `preview:export`, `preview:frame-next`, `preview:second-prev`.
- **Data** — the real `index.html` and `tabs.js`, `anim:shortcut` events recorded.
- **Limits** — `preview.js` is not loaded here : the event is sent, the reaction is the next test's.
</details>

### `search : « / » goes to the search field of the view on screen`

« / » is the habit for search : it must reach the field of the view in front.

<details><summary>Checks, data, limits</summary>

- **Checks** — no panel : `/` goes through ; with the panel shown and a search field in `.gallery-head`, `/` is swallowed and focuses it.
- **Data** — an `<input type="search">` added by the test.
- **Limits** — the field is the test's own ; which field wins among several is not tried.
</details>

### `Aperçu (preview.js) : Space pauses then plays, ← → seek one frame, Shift one second, R replays, Shift+E exports`

Stepping frame by frame is how someone checks an animation before exporting it.

<details><summary>Checks, data, limits</summary>

- **Checks** — play / pause alternates `data-paused` and sends `anim:pause`, `anim:play` ; clicking the picture focuses `#preview-stage` ; `second-next`, `frame-next`, `frame-prev`, `second-prev` ×2 seek to `1`, `1.04`, `1`, `0`, `0` ; the readouts show `0.00 s / 4.00 s` and `image 1 / 100` ; export clicks `#export-start` once ; replay sends exactly `{ type: 'anim:play', t: 0 }`.
- **Data** — `web/preview.js` in jsdom ; the frame's `postMessage` recorded and answering each seek with a stand-in picture ; an `anim:ready` of 4 s at 25 fps.
- **Limits** — no real animation, nothing drawn ; the actions come as `anim:shortcut` events, not keys.
</details>
