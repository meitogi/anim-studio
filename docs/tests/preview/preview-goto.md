> Français : [preview-goto.fr.md](preview-goto.fr.md)

# `test/preview/preview-goto.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/preview-goto.test.mjs`

Screen in jsdom : the real `index.html` with `web/preview.js` (and `web/shortcuts.js`, `web/settings.js` and the tabs through `test/tabs-dom.mjs` for the last test) ; each `anim:seek` to the frame is answered after 1 ms.

### `gotoTime : seconds with a point or a comma, image numbers from 1, clamped ; anything else refused`

« Aller à » must understand what people type : `1,5` as well as `1.5`, image numbers from 1, and refuse the rest.

<details><summary>Checks, data, limits</summary>

- **Checks** — image `46` at 4 s / 25 i/s → 1.8 ; `' 1 '` and `0` → 0 ; `999` → 3.96 ; time `1.5`, `1,5`, `2`, `,25`, `1.5 s` → 1.5, 1.5, 2, 0.25, 1.5 ; `12` → 4 ; `''`, `abc`, `1.2.3`, `-1`, `1:30`, `4e2`, `46 images` → null for both ; image `1.5` → null.
- **Data** — the function called directly at 25 and 30 i/s.
- **Limits** — 24 and 60 i/s are not tried ; the field itself is the next tests.
</details>

### `step buttons : off with no animation ; ›  one image, Maj one second, ‹ back, each pauses`

Checking a frame means stepping one image at a time ; the buttons must move exactly one image, or one second, and pause.

<details><summary>Checks, data, limits</summary>

- **Checks** — no animation : both off, time `–` ; three › → seeks 0.04, 0.08, 0.12, « image 4 / 100 », paused ; Maj+› → « 1.12 s », image 29 ; ‹ → 28 ; two Maj+‹ → « 0.00 s », image 1 ; at 50 i/s chosen for export, › → « image 2 / 200 ».
- **Data** — a tab `exemple`, 4 s at 25 i/s.
- **Limits** — the arrow keys are not tried, only the buttons.
</details>

### `« Aller à » : 46 in image, 1.5 or 1,5 in s, Entrée pauses there ; clamped ; garbage refused ; Échap gives up`

Typing a time or an image must land there and pause ; a wrong entry must be refused visibly and change nothing.

<details><summary>Checks, data, limits</summary>

- **Checks** — fields not editable without animation ; while playing they show `0.50` and `13` ; focusing pauses (one `anim:pause`) and a late time does not overwrite the typing ; Entrée on `46` → seek 1.8 ; `1,5` s → image 38 ; `12` s, `500` → the end ; `0` → image 1 ; `abc`, image `1.5`, `-1`, empty → class `refused`, `aria-invalid`, old value back, no seek, red gone after 750 ms ; Échap and leaving give up.
- **Data** — the same tab and frame stub.
- **Limits** — typing is simulated by `textContent` and events ; the red is timed by a fixed 750 ms wait.
</details>

### `per tab : switching shows the other animation's time and image, and back`

Each animation tab keeps its own position ; switching must show that tab's time and image, not the last one's.

<details><summary>Checks, data, limits</summary>

- **Checks** — `exemple` at image 32 → « 1.24 s / 4.00 s » ; tab `long` → `–`, › off ; ready (2 s, 30 i/s) → « image 1 / 60 » ; `1,5` → image 46 ; seeks `exemple@1.24`, `long@1.5` ; back to `exemple` → its bar again.
- **Data** — two tabs built inline.
- **Limits** — the tab events are fired by the test, not by `web/tabs.js`.
</details>

### `« Aller à une image » : I by default, scope Aperçu, in Raccourcis ; it focuses the image field, paused`

A key to jump to an image saves reaching for the mouse ; it must be listed in Raccourcis and work only with Aperçu open.

<details><summary>Checks, data, limits</summary>

- **Checks** — `SHORTCUTS` holds `{ id: 'goto-image', label: 'Aller à une image', key: 'I', scope: 'preview' }` ; Raccourcis shows it with « Aperçu ouvert » ; it can be reassigned to Maj+I ; `i` on the page is caught, focuses the image field, pauses ; `10` → image 10.
- **Data** — the page with the tabs, shortcuts and settings scripts ; the frame stub.
- **Limits** — only `i` on the page is tried ; the key doing nothing with Aperçu closed, and clashes with other shortcuts, are not.
</details>
