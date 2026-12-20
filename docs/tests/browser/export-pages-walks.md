> Français : [export-pages-walks.fr.md](export-pages-walks.fr.md)

# Export, pages and walks

The videos made in the browser, the plan pages, and the walks through a release.
Chapter : [README.md](README.md)

## `test/browser/export-look.mjs`

Measures what the motion blur and « Comme la vidéo » really do to a real export, frame counts and steps included.

<details><summary>Checks, data, limits</summary>

- **Drives** — `nitrites-s01-titre` (8 s) in Aperçu : WebM, 30 i/s, blur ×4 in the bar ; « Comme la vidéo » on, blur ×8, off ; five WebM exports (30 i/s none, ×4, ×8 ; 60 i/s none) and a 240 i/s reference ; ffmpeg on the files.
- **Checks** — the line `Flou de mouvement ×4 : l'export prend environ 4 fois plus de temps.` ; 10 frames or more in 2 s, all on the 1/30 grid ; with ×8 the stage is `data-blurred`, 16 sub-frames or more ; off, opacity back to `1` ; every job `done` ; frame counts 240, 240, 240, 480, 1920 ; 60 i/s steps between 15.9 and 17.1 ms.
- **Data** — the running studio ; overwrites `work/exports/nitrites-s01-titre.webm` ; proofs and `measure.json` under `.tmp/proofs/export-look/` ; ffmpeg on the host ; up to 15 min per job.
- **Limits** — at each of the three moments the ×8 band must be 70–115 % of the reference's and the sharp one ≤ 2 px (measured 2026-12-20 : 87, 90, 88 % ; sharp 0–1 px) ; ×4 is measured, not asserted ; SSIM is printed only (at t = 0.2 s the sharp frame scored closer to the reference, 0.9604 against 0.9536, with a 1 px band against 75).
</details>

## `test/browser/queue.mjs`

Keeps the exports queue honest with real encodes : two jobs one after the other, cancel, the files right, the notifications switch.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with no token : seeks timed in a frame placed like the queue's ; a WebM of `nitrites-s01-titre`, then of `exemple` while the first encodes ; the Exports popover ; cancel the waiting then the running job ; the Notifications switch, permission granted then denied (a stand-in `Notification`).
- **Checks** — 120 ms or less per seek ; rows `waiting` then `running`, counter 2, both `done` with `Enregistré dans /work/exports/`, counter hidden ; VP9 with alpha, 2 s / 60 and 8 s / 240 frames ; frames differ and match the live stage with SSIM above 0.9 ; both cancelled rows `Annulé`, no export frame left ; denied shows « bloquées par le navigateur », the switch off.
- **Data** — writes `work/exports/exemple.webm` and `nitrites-s01-titre.webm` ; ffmpeg and ffprobe on the host.
- **Limits** — the permission answer is a stand-in, the browser's own prompt is not tested ; the 120 ms bound depends on the machine.
</details>

## `test/browser/toast.mjs`

Keeps the end-of-export notice right : its text names the file, a second export gets `-2`, it stays inside a narrow window, « Voir dans Exports » works.

<details><summary>Checks, data, limits</summary>

- **Drives** — Galerie › `exemple` in Aperçu, the frame rate label read ; a WebM export, then a second after the first notice closes ; the notice held for pictures at 1440 and 400 ; « Voir dans Exports » ; the notifications switch.
- **Checks** — `Export terminé : exemple.webm`, then `Export terminé : exemple-2.webm` ; the narrow notice 16 px or more inside the window ; the popover opens and the notice goes ; the switch matches the stored choice and the permission.
- **Data** — deletes and rewrites `work/exports/exemple*.webm` (WebM only : the agent browser has no H.264).
- **Limits** — the frame rate label is not compared ; the files on disk are only listed in the result, not asserted ; the switch's expected state is computed from what the page reads, so a wrong default on both sides passes ; MP4 not covered.
</details>

## `test/browser/showcase-export.mjs`

Exports every « Vitrine » animation through the page's own queue, as a person would, and checks each file is a video.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/galerie` : each animation of the list opened in Aperçu, WebM, queued ; the queue polled until all are done.
- **Checks** — at least as many rows as animations ; every row `done` within 60 min ; each `work/exports/<name>.webm` exists and ffprobe finds a video stream.
- **Data** — the 13 animations of its list in `work/animations` ; overwrites their WebM ; ffprobe on the host.
- **Limits** — size, duration and resolution are printed, never compared to the animation, and the frame count is not read ; a WebM left by an earlier run would pass (no freshness check) ; its list now holds the same 13 names as `showcase.mjs` (not run since the five `ouverture-*` were added : the agent browser cannot open the studio origin).
</details>

## `test/browser/pages-page.mjs`

Keeps the plan pages reachable : the « Pages » menu opens a page in its own tab, a « Page prête » reply gives a card, a click on the gauge opens Aide at its section.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` : « Pages » › « Toutes les pages » › `exemple` ; a reply `Page prête : [Carnet de notes](/pages/exemple/)` fed through `receive` ; context at 46 %, the gauge clicked, Aide closed.
- **Checks** — a visible page frame for `exemple` whose address holds `/pages/exemple/` ; a result card exists ; after the click Aide is open on its « usage » tab with `help-context` shown.
- **Data** — `work/pages/exemple` ; fake messages only.
- **Limits** — the card's button labels are only printed, not compared, and the gauge's 46 % is not read ; the list of pages is not compared.
</details>

## `test/browser/page-launch.mjs`

Keeps a plan page able to start a session : its « Lancer » fills the prompt box, sends nothing.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/page/lanceur` : real mouse events on the page's « Lancer » inside its frame, at a fixed point ; the page calls `startSession(prompt)`. L1 from a new session ; L2 after the box is emptied and the rail's first session (one with an id) opened.
- **Checks** — the prompt box starts with « Décris en une phrase » ; no message sent ; Stop hidden. L2 : still so 1.5 s after the new session is shown (the server's `reset` has arrived), without the old session's draft.
- **Data** — `work/pages/lanceur/index.html`, written for this check, not verified by the suite ; no token.
- **Limits** — the click is a fixed pixel point : a change in the page's layout clicks elsewhere ; the focus is printed, not asserted ; L2 fails when the rail has no session ; the comment says it checks the page lists the animations, it does not.
</details>

## `test/browser/release-walk.mjs`

The release's walk, pinned : timeline drag, the tab row's fade and keyboard, tab titles, unsaved dots, leaving during an export, the shortcut swap, the install line.

<details><summary>Checks, data, limits</summary>

- **Drives** — a fresh start for the first two steps : the timeline dragged to 75 % ; many tabs then a click in the middle ; focus, ArrowRight, Entrée, Suppr on the tab row ; `nitrites-s01-titre`'s tab ; the project editor typed, then restored ; a WebM ×4 running, then a `beforeunload` ; F on Galerie and « Échanger » ; Aide › Lancer.
- **Checks** — timeline max 2 s, step 1/30, paused near 1.5 s, `image N / 60` matching ; the row cut with a mask, the active tab within its edges ; one tab stop ; the tab label equals the animation's `<title>`, URL `/animation/<name>` ; the dot `CLAUDE.md, non enregistré` ; leaving blocked while running only ; `F / G` then `G / F` ; the exact `irm https://raw.githubusercontent.com/meitogi/anim-studio/main/install.ps1 | iex` line.
- **Data** — `work/` read (titles, `projects/nitrites/CLAUDE.md`, `pages/exemple`) ; writes `work/exports/exemple.webm`.
- **Limits** — the leave prompt is a synthetic event, the browser's own dialog is not seen ; the fade is checked by the active tab's edges, not by what it hides.
</details>

## `test/browser/walk.mjs`

A walk through every screen that records friction — cut labels, wrapped bars, Tab order — as text to read, without failing.

<details><summary>Checks, data, limits</summary>

- **Drives** — `/` with no token : Galerie, Aperçu beside and en grand, Aide › Bibliothèques, the rail, Fichiers › Claude, a page en grand, the project editor, `@nitr`, Réglages, a WebM ×4 of `exemple`, a 40-step Tab walk, `G` in several fields, Space on the stage, the narrow pages.
- **Checks** — nothing is compared : counts, cut texts, the Tab order and key results are returned as notes. It fails when the export does not end in 120 s or ends in any state but `done`, a wait times out or a selector it clicks is missing.
- **Data** — the running studio ; writes `work/exports/exemple.webm`.
- **Limits** — every friction it finds still passes, it must be read ; a missing editor selector returns nothing and passes ; the export's `done` state is checked (not run since : the agent browser cannot open the studio origin), not its file.
</details>
