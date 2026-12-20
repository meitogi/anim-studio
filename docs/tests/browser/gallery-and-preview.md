> Français : [gallery-and-preview.fr.md](gallery-and-preview.fr.md)

# Gallery and preview

The gallery's cards, Aperçu, its Réglages and the shipped animations, in a real browser.
Chapter : [README.md](README.md)

## `test/browser/gallery.mjs`

The one place where an animation goes from the gallery to a real video file : MP4 and WebM encoded, probed, cancelled, downloaded.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` : Galerie (each card without its format scrolled into view : thumbnails are made only for the cards shown), `exemple` in Aperçu, Rejouer, seeks at 0.3 and 1.0 s, background and aspect ; « Exporter » in MP4 then WebM ; « Exporter et télécharger » ; « Annuler » on a running job ; a WebM of `nitrites-s01-titre`.
- **Checks** — each card reads `format · N s · N i/s · dd/mm hh:mm`, `exemple` `16:9 · 2 s · 30 i/s` ; the chat stays 300 px or wider ; the two seeks give different frames ; `Enregistré dans /work/exports/exemple.` ; ffprobe : H.264, 30/1, 2 s ±0.05, 60 frames, no audio ; VP9 with alpha, 60 frames ; one download `exemple.webm` (a `blob:` link), a row reading `exemple.webm téléchargé · …` with its « Télécharger » link ; the cancelled row's state is `cancelled` (its « Annulé » label is only printed) and Aperçu's clock moves during the export ; the 8 s WebM is VP9 with 240 frames, its frames at 1, 4 and 7 s differ and none is flat.
- **Data** — the running studio ; writes and overwrites `work/exports/exemple.mp4`, `exemple.webm`, `nitrites-s01-titre.webm` ; ffmpeg and ffprobe on the host.
- **Limits** — if the MP4 export is refused (no H.264 encoder in the browser) the MP4 step is a SKIP, not a failure ; the download is caught by replacing the link's click ; frames only have to differ, not to match the animation.
</details>

## `test/browser/gallery-scale.mjs`

Keeps a gallery of 200 animations usable : cards paint, no blank card after a scroll, one live preview at a time, sort and search.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with `gen-001` … `gen-200` : 48 cards on a cold then a warm thumbnail cache, a scroll to the end a screen at a time, a hover on two cards, a sort by name, `cube` searched, the header at 400.
- **Checks** — `/api/animations` lists at least 200 `gen-*` ; 48 cards, no finished card without a decoded picture, at most two animation frames on the page ; at the end every card shown, no card in error state ; exactly one `iframe.live` while hovering, none after ; the count reads `N sur M` ; no sideways scroll at 400.
- **Data** — animations made by `test/browser/gen-animations.mjs` (half canvas, half three.js), to remove afterwards by hand with `--remove` (the suite does not) ; the browser's IndexedDB thumbnail cache, emptied before the cold run.
- **Limits** — first-paint and memory timings are returned, never compared : a slow gallery passes ; the count after `cube` is checked by its form, not its number ; the sort is checked on the first two names only.
</details>

## `test/browser/fix-gsap.mjs`

Pins two fixes : the GSAP example plays in Aperçu and has its thumbnail, and the chat's « working » line stays on one line.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/galerie` dark : the card of `nitrites-parcours-corps`, opened in Aperçu ; a fake working row (`Compose…`, 128 s, a long Bash detail) injected in the chat at 1440 and 400.
- **Checks** — the card does not read « Pas de miniature » ; `#preview-time` changes over 2 s ; the working row's parts sit within 2 px of each other and its detail is cut (wider than its box).
- **Data** — `nitrites-parcours-corps` in `work/` ; no token, no chat turn.
- **Limits** — the absence of a placeholder is checked, not a decoded picture ; a clock that moves over a blank stage passes ; the working row is injected, not streamed.
</details>

## `test/browser/hover-flash.mjs`

Keeps the hover preview from flashing : the live frame stays invisible until it has drawn, then shows.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/galerie` dark : hovers `nitrites-parcours-corps` then `exemple`, 60 px under the card's top, reads the live frame's opacity at once and 3 s later.
- **Checks** — opacity `0` right after the hover, `1` after 3 s, for both cards.
- **Data** — both animations in `work/` ; no token.
- **Limits** — the first reading is immediate : a frame already shown fails, and a missing frame fails the same way ; the hover point is a fixed offset.
</details>

## `test/browser/goto.mjs`

Keeps Aperçu's frame-by-frame controls exact : the time and image counters, steps, Maj+steps, typed times and images, refused input.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/animation/exemple` : `0` + Entrée in the time box ; next three times, Maj+next, previous ; `46` in the image box, then `12` and Échap ; Maj+previous ; `1,5` ; `abc` ; `i` on the stage.
- **Checks** — `0.00 s / 2.00 s`, `image 1 / 60` ; `0.10 s`, `image 4` ; `1.10 s`, `image 34` ; `1.07 s`, `image 33` ; `46` gives `1.50 s` and pause ; Échap keeps 46 ; `0.50 s`, `image 16` ; `1,5` gives `1.50 s` ; `abc` is refused and keeps focus ; `i` focuses the image box ; at 400 the toolbar holds in two rows at most, nothing sticking out.
- **Data** — `work/animations/exemple/` read only (checked to exist) ; clears the saved tabs and steps keys of the page before each scenario.
- **Limits** — every value assumes `exemple` lasts 2 s at 30 i/s : a different sample fails the whole suite ; the toolbar is measured wide but asserted only at 400.
</details>

## `test/browser/params.mjs`

Keeps the Réglages live : a change redraws the stage at once, « Non enregistré » shows, and (with `--set save=1`) a save survives a reload.

<details><summary>Checks, data, limits</summary>

- **Drives** — Galerie › `exemple` in Aperçu, Réglages open ; `titre` set to « Nitrites et jambon », `couleurBande` to `#b03a2e`, the stage held at 1.5 s ; the 400 px sheet. With `--set save=1` : Enregistrer, reload, then the defaults saved back.
- **Checks** — Réglages beside the stage ; `Non enregistré` ; at least 100 of 2304 cells of the frame changed ; with save, `Enregistré` and both values back after reload, then the title back to `Nitrites` ; Réglages under the stage at 400.
- **Data** — the running studio ; with `save=1` writes `work/animations/exemple/params.json`, left on disk with the defaults, otherwise nothing.
- **Limits** — the stage is shown to change, not to use the typed values ; the saved `params.json` is read best-effort, its content never checked ; without `save=1` the save steps are SKIP.
</details>

## `test/browser/showcase.mjs`

Proves each shipped « Vitrine » animation plays and can be scrubbed : beginning, middle and end held still.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/galerie` dark at 1440, per animation : Ouvrir, Aperçu « en grand », replay, then the scrub at 10 %, 50 % and 95 % of its duration.
- **Checks** — the clock moves over 2 s ; each scrub target reached within 0.05 s, paused ; no « En attente ».
- **Data** — the 13 animations of the suite's list in `work/animations` ; no token, no chat.
- **Limits** — motion and scrub only, never what is drawn ; up to 45 s for the clock to start, per animation.
</details>

## `test/browser/fresh-examples.mjs`

Checks what a new install shows : the « Exemples » project with its sessions, each opening on its history, and every example in Galerie with its thumbnail.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh install with no token : the rail's `Exemples` group, each session listed by `/api/sessions` opened in turn, Galerie at 1440 dark and 400, each card without a decoded thumbnail scrolled into view (they are made only for the cards shown).
- **Checks** — 9 session rows (`--set sessions=`) ; each opened session is current, its first message starts with its title, a reply exists ; exactly 14 cards (`--set animations=`), every thumbnail decoded.
- **Data** — a fresh stack with the shipped examples ; reads `/api/sessions` ; the delete checks (one session, one animation, the project) are done by a shell around the suite, not by it.
- **Limits** — 9 and 14 are fixed defaults : another showcase fails on the number ; the message counts are printed, not compared.
</details>
