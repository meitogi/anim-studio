> Français : [router.fr.md](router.fr.md)

# `test/layout/router.test.mjs`

The studio's addresses and the browser's Back / Forward. Chapter : [README.md](README.md)

## `test/layout/router.test.mjs`

Screen in jsdom : the real `index.html` with the page's `app.js`, `copy.js`, `tabs.js`, `files.js`, `pages.js`, `layout.js`, `gallery.js` and `router.js` run as classic scripts ; `fetch` answers 120 animations (`a-1` … `a-120`), a small file tree (`work`, `claude`) and a page `notes` ; Aperçu, `projects.js`, the thumbnails and the WebSocket are stand-ins.

### `routes : every place has its readable path, and reads back the same`

An address someone copies or bookmarks must open the same place again, and a wrong one must open nothing.

<details><summary>Checks, data, limits</summary>

- **Checks** — 17 places : `format()` gives the address and `parse()` gives the place back, key for key — e.g. `/galerie?session=<S1>&grand`, `/animation/logo%20anim%C3%A9`, `/fichiers/memory/?racine=claude`, `/editeur/projects/nitrites/CLAUDE.md`, `/videos/nitrites`, `/terminal` ; `/session/pas-un-uuid` and `?session=x` give no session, `/nimporte-quoi` and a broken `%E0%A4%A` no view.
- **Data** — two literal session ids ; the place's defaults (root `work`, kind `dir`).
- **Limits** — the two functions alone : no page state.
</details>

### `each panel move is one history entry ; Back / Forward restore it`

Back must undo one move in the panel, as in any site — not jump out of the studio or skip several steps.

<details><summary>Checks, data, limits</summary>

- **Checks** — gallery, an animation, « En grand » twice, a page, Fichiers, a folder, closing : addresses `/galerie` … `/fichiers/animations/`, `/`, eight new entries ; `#panel-newtab` points at the current address in `_blank` ; `history.back()` step by step restores each address and view (Aperçu `a-5`, beside then wide) ; the ← button and `history.forward()` add no entry.
- **Data** — the 120 animations, the tree, the page ; `preview.open` recording the name.
- **Limits** — jsdom's history, not a browser's ; Aperçu is a stand-in, so the animation itself is not shown.
</details>

### `Back to the gallery : at the card clicked, with its scroll ; the chat untouched`

Coming back from an animation, the person expects the gallery where they left it, not at the top, and their draft intact.

<details><summary>Checks, data, limits</summary>

- **Checks** — gallery scrolled to 900, card `a-70` opened, then Back : the gallery's `scrollTop` is 900 again, `a-70` is the one `.selected` card, the chat's `scrollTop` is 77 and the prompt still holds `brouillon`.
- **Data** — the 120 animations ; scroll values and draft set by the test.
- **Limits** — without layout nothing clamps the scroll : the test reads back the value the router stored.
</details>

### `a reload : the place and the history entry (scroll, card) come back`

A reload in the middle of the gallery must not lose the place in a long list.

<details><summary>Checks, data, limits</summary>

- **Checks** — opened at `/galerie` with the entry `{ n: 3, scroll: { panel: 640 }, card: 'a-90' }` : scroll 640, view `gallery`, `a-90` selected, the back step enabled.
- **Data** — the history state written before `router.js` runs.
- **Limits** — `n: 3` is set but not checked.
</details>

### `loading each route opens its place, and pushes nothing`

Opening an address directly (a bookmark, a link from a plan) must land on that place without adding history.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/animation/a-3?grand` (Aperçu `a-3`, wide, nothing stored), `/page/notes` (its frame), `/fichiers/animations/a-1/index.html` (the file shown), `/fichiers/memory/?racine=claude`, `/editeur/CLAUDE.md?racine=claude` (an editor, tab `CLAUDE.md`), `/videos/nitrites`, `/terminal`, `/pages`, `/galerie`, `/session/<S1>` ; a missing file falls back to its folder ; `history.length` unchanged each time.
- **Data** — the tree, `/api/files/text` answering `texte`, `/api/sessions` answering `[]`.
- **Limits** — mostly presence checks : a view opened with the wrong content passes ; the editor's text is not read.
</details>

### `a session in the URL is resumed for display : no message is sent ; opening one rewrites the entry`

An address with a session must show that conversation, without sending anything to Claude, and follow the session shown.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/galerie?session=<S1>` sends exactly `[{ type: 'resume', sessionId: S1 }]` ; a state for S2 rewrites the address to `?session=<S2>` without a new entry ; `reset` gives `/galerie` ; with the panel closed it becomes `/session/<S2>` ; no `send` ever ; `/terminal` with S2 as the server's idle session gives `/terminal?session=<S2>`.
- **Data** — a WebSocket recording each message ; server messages fed through the page's `receive`.
- **Limits** — the server is hand-written messages ; the transcript's rendering is not looked at.
</details>

### `Alt+← / Alt+→ : one panel step ; not inside a text field`

Alt+← is a word jump while typing : it must not throw away the panel's place from inside the prompt box.

<details><summary>Checks, data, limits</summary>

- **Checks** — after opening Pages (`/pages`) : Alt+← in `#prompt` is not prevented and the address stays ; on the page it is prevented and goes to `/` ; with nothing before it is left to the browser ; Alt+→ comes back to `/pages`.
- **Data** — keydown events on `#prompt` and on the body.
- **Limits** — « handled » is read from `defaultPrevented` ; the word jump itself is not seen.
</details>

### `« Voir le plan › » : /videos/<sujet> ; that Vidéos tab keeps its plan, a new one from the menu has none`

The link from a plan's card must open that plan, and a second Vidéos tab must not overwrite it.

<details><summary>Checks, data, limits</summary>

- **Checks** — `openVideos('nitrites')` gives `/videos/nitrites` ; Galerie then that tab gives it back ; the menu's Vidéos gives `/videos` and a second Vidéos tab.
- **Data** — the stand-in page.
- **Limits** — checked through addresses and the tab count ; the plan shown is not read.
</details>

### `steps : Back reopens a closed tab at its place ; a closed terminal is skipped ; ← → name where they go ; the list of steps`

Back is also the way to recover a tab closed by mistake ; its tooltip must say where it leads.

<details><summary>Checks, data, limits</summary>

- **Checks** — tips `Retour : rien avant`, `Retour : a-5 (Alt+←)`, `Avance : rien après`, `Avance : Terminal (Alt+→)` ; right-click on Back : `Étapes précédentes` with `a-5 — fermé, le rouvrir`, `Galerie`, `Chat` ; choosing the first reopens `a-5` in its place between Galerie and Terminal ; a closed terminal is skipped ; `history.go(-1)` lands on `/animation/a-5`.
- **Data** — the 120 animations ; clicks and `contextmenu` dispatched.
- **Limits** — exact French strings : any rewording fails it ; the Alt keys named in the tips are not pressed here.
</details>

### `an animation tab reads as its <title> (the folder in its tooltip), the folder name when it has none ; a tab opened before the list came gets it`

A tab named `a-7` says nothing ; the animation's own title is what the person recognises.

<details><summary>Checks, data, limits</summary>

- **Checks** — `a-7` reads `a-7` at once, then `Nitrites — S01 Titre`, tooltip `Nitrites — S01 Titre — animations/a-7/` ; `a-8`, with no title, stays `a-8`.
- **Data** — the seventh animation given the title `Nitrites — S01 Titre`.
- **Limits** — « later » is ten ticks ; a title arriving later than the list is not tried.
</details>
