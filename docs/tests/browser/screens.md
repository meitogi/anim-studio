> Français : [screens.fr.md](screens.fr.md)

# The screens

The header, the panels, the tabs and the addresses, measured in a real browser.
Chapter : [README.md](README.md)

## `test/browser/header.mjs`

Keeps the header usable at every width : buttons labelled, nothing cut at 400 px, Paramètres and Aide reachable, shortcuts re-assignable.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with no token : the header wide and at 400, the narrow menu, the Paramètres tabs, the token badge and the Exports line, `?` for Raccourcis, Galerie moved to Alt+G (a conflict with Fichiers), `,` for Paramètres, reset ; the Aide tabs.
- **Checks** — icon buttons have a title, an svg of 12 px or more, a width of 40 px or less ; at 400 `anim-studio` is not cut, the page does not widen, Aide and Paramètres sit in the narrow menu ; `#launch-open` is gone ; the badge opens Token and the Exports line Notifications ; Alt+G opens Galerie, the conflict names « Galerie », G no longer opens Galerie, reset gives `G` and an empty stored map ; Lancer is the first Aide tab, 30 library rows or more, `three` with a `0.x.y` version and `MIT`, every Aide link opens in a new tab.
- **Data** — the running studio ; writes the `anim-studio.shortcuts` key of the browser's localStorage, cleared at the end.
- **Limits** — the threshold of 30 libraries and the `three` row are written in the suite ; only G and Alt+G are tried ; the Notifications tab's content is not read.
</details>

## `test/browser/layout.mjs`

Walks every panel the way a person does — token window, result card, side panel, splitter, delete, narrow sheet, `@` from drag and drop — and measures alignment.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh `/` : a wrong token typed then « Plus tard » ; a reply fed through the page's `receive` with a result card ; « Ouvrir à côté » ; the splitter dragged to x = 560 ; an animation and an upload deleted ; the narrow sheet and drawer ; a card and a folder dropped on the chat ; then every control of every view measured, wide and narrow, light and dark.
- **Checks** — badge `absent` and the error line ; the card button `Ouvrir à côté ›`, no `<a>` in the messages ; the panel grows by more than 100 px and keeps its width ; the deleted animation is gone from the grid and the disk, `exemple` intact ; no delete on `package.json`, `.claude`, `node_modules`, `animations` ; the prompt reads exactly `@animations/exemple/ @animations/ @videos/ ` ; rows aligned and controls centred within 1 px.
- **Data** — the running studio ; copies `exemple` to `a-supprimer` and writes `uploads/a-supprimer.txt` in `work/`, then deletes both ; crops go to `.tmp/proofs/align`.
- **Limits** — a control that is no longer on screen is only logged (« not on screen »), so a vanished button passes ; at most three boxes per row and forty controls per container are measured ; the drops are `DataTransfer` events, not a real drag.
</details>

## `test/browser/views.mjs`

Keeps the four ways a panel is shown working : beside the chat, « En grand », the folded rail, the 400 px drawer.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh `/` : the rail folded and unfolded, Galerie beside ; Galerie, Fichiers, Aperçu with Réglages and the page `exemple` beside, « En grand », then at 400 ; the « Pages » menu wide and narrow ; two page tabs, switch, close one.
- **Checks** — the folded rail hides the session list and shows `›` and `+` ; beside, the panel takes 80 % of the width at most ; « En grand », at least the page width minus 2 px, chat and rail hidden ; no « En grand » at 400 ; the menu lists `exemple`, and clicking it closes the menu and opens the panel ; switching back keeps the same frame window ; one page tab after closing.
- **Data** — the running studio ; copies the page `exemple` to `pages/sources-test` titled « Sources », removed at the end ; sets the browser's `anim-studio.panelMode` to `beside`, left set.
- **Limits** — beyond the waits for content (cards listed, `/ 2.00 s` and a setting, the page frame) only geometry is measured : a panel that shows the wrong content passes ; the kept frame proves it was not reloaded, not what it shows.
</details>

## `test/browser/tabs.mjs`

Keeps the tab row of 0.2 : one Galerie to start, tabs in opening order, the « + » picker, fast switching, Back reopening a closed tab.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh `/` : the menu's Galerie, then three animations, two terminals, two Fichiers, a page ; « + » with `nitr` typed ; the « ⌄ » list ; six switches between two animations, timed ; × on an animation tab, Back, the steps list ; « En grand » with the tabs.
- **Checks** — the row starts with `gallery:Galerie | animation:nitrites-s01-titre | animation:exemple | animation:nitrites-style-a | terminal:Terminal | terminal:Terminal 2 | files:work | files:animations | page:` ; `exemple` shows `2.00 s` ; picker rows hold `nitr` with an `ouvert` mark ; each switch paints and gets its first `anim:time` under 300 ms ; after Back the URL is `/animation/nitrites-s01-titre`.
- **Data** — the running studio with `nitrites-style-a` in `work/` ; writes nothing in `work/`, clears the browser's saved tabs (`anim-studio.tabs`) and steps.
- **Limits** — 300 ms is an absolute bound, a loaded machine fails it ; the sequence is a prefix, extra tabs after the page pass ; the « ⌄ » list is read, not compared, and « En grand » only waits for the wide panel.
</details>

## `test/browser/urls.mjs`

Keeps the studio's addresses honest : Back and Forward restore the scroll and the card, a reload keeps « En grand », Alt+arrows move between panels.

<details><summary>Checks, data, limits</summary>

- **Drives** — copies `exemple` to `urls-01` … `urls-40`, then `/galerie` : scroll to `urls-30`, open, Back, Forward ; reload `/animation/exemple?grand` ; `/page/exemple` in a second tab ; Alt+← and Alt+→ between `/galerie` and `/pages`, then Alt+← inside the prompt box.
- **Checks** — 41 cards or more ; the scroll restored within 4 px and `urls-30` selected and on screen after Back ; the URL `/animation/urls-30` after Forward ; the « new tab » link of the reloaded view points to its own address with `target=_blank` ; after reload the URL keeps `grand` and the clock reads `/ 2.00 s` ; the second tab reaches `page:exemple` while the first stays on `/galerie` ; Alt+← in the prompt box leaves the path on `/pages`.
- **Data** — 40 copies in the real `work/animations`, removed at the end.
- **Limits** — the copies are made before the cleanup is armed : a copy that fails half-way leaves folders behind ; the second tab's state is read, its painted page is not.
</details>

## `test/browser/contrast.mjs`

Keeps every text and control readable in light and dark : a colour change that drops below the contrast ratios fails here.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` at 1440, light then dark : Galerie, Aperçu of `exemple`, Fichiers, Terminal, Pages, the Paramètres and Aide tabs, the confirm dialog, the Exports popover, the narrow menu ; a walker injected in the page measures every visible element.
- **Checks** — text at 4.5 : 1, body text at 7 : 1, control edges at 3 : 1 against what is behind ; the colour variables : `--accent` 3 : 1 on `--panel` and `--bg`, `--fg` 7 : 1 and `--muted` 4.5 : 1 on both, `--line-strong` (else `--line`) 3 : 1, `--panel` against `--bg` 1.04, `--hover` against `--panel` 1.08, `--accent-fg` on `--accent` 4.5 ; every failure listed.
- **Data** — the running studio, no token ; writes its measures to `.tmp/proofs/contrast/<label>.json` (`<label>` from `--set label=`, `run` by default ; `PROOFS` replaces the folder).
- **Limits** — the stage, the terminal, the frames, videos, canvas, svg and thumbnails are left out ; disabled controls and text over an image are skipped ; only the states listed are visited (no Vidéos, no question card).
</details>

## `test/browser/polish2.mjs`

Keeps dialogs from overflowing at 1280×720 and 1440×900, every view tab closable, and the export's flying chip landing.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` light and dark : Paramètres, Aide, the confirm dialog, the Exports popover, Galerie, the terminal, Aperçu ; each dialog's scroll boxes at two sizes ; then the × of Fichiers, Vidéos, Terminal and Pages ; an export's flight captured at 0, 200 and 440 ms, the jobs cancelled.
- **Checks** — no scroll box overflows (except the Bibliothèques tab's body, vertically, and Raccourcis' at 720 px high) ; the tab list stays in view ; a dialog keeps one width across its tabs ; each view tab has its × and the terminal's says `Fermer (arrête ce terminal)` ; closing returns to Galerie ; the flying chip disappears.
- **Data** — the running studio, no token ; starts three exports of `exemple` in the format selected on screen (MP4 unless changed) and cancels the running ones.
- **Limits** — the first step only takes pictures (each dialog, tab and view is waited for, no picture is compared) ; the flight step now fails when the export queued no job or one that failed at once (not run since : the agent browser cannot open the studio origin) ; the exceptions are fixed by tab name ; with `phase=before` the close and flight steps do not run.
</details>

## `test/browser/walk-fixes.mjs`

Pins the fixes found by the expert walk : library order, project names uncut, Claude's files folded, the narrow header, the keys typed inside a field.

<details><summary>Checks, data, limits</summary>

- **Drives** — Aide › Bibliothèques ; the rail's project buttons by hover and Tab ; `/fichiers/?racine=claude` ; the header at 400 ; `/animation/exemple?grand` with Réglages ; Galerie's head ; Aperçu's transport (play, click, Space, ArrowRight) ; Tab order ; `G` typed in the Pages search, the editor, a page, the prompt, then outside a field.
- **Checks** — the first libraries are `three, gsap, pixi.js, lottie-web, d3`, `@fontsource/` last ; project buttons at opacity 0 at rest, 1 on hover and Tab ; Claude's list starts `CLAUDE.md`, `memory`, then the folded technical files ; the header fits 400 px ; Space after a click on the picture pauses ; Tab from the prompt lands on `Joindre` ; `G` opens Galerie only outside a field.
- **Data** — the running studio, no token ; nothing saved.
- **Limits** — the library order is written in the suite : a toolkit update fails it with no defect ; tolerances (4 px, 8 px) are fixed numbers ; a cut name is found by `scrollWidth` only.
</details>
