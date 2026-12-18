> Français : [preview-tabs.fr.md](preview-tabs.fr.md)

# `test/preview/preview-tabs.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/preview-tabs.test.mjs`

Screen in jsdom : the real `index.html` with `web/preview.js` and `web/params.js` ; tab events fired by the test, the frames' `postMessage` recorded and seeks answered.

### `switching animation tabs : each its frame, kept and paused ; back as it was, nothing reloaded`

Switching between animation tabs must not reload them : each keeps its frame, its time, its look and its unsaved Réglages.

<details><summary>Checks, data, limits</summary>

- **Checks** — `exemple` gets `…/animations/exemple/`, stage ratio 9/16 ; after a new look (black, 1:1, `Gras`), time 1.25 and a click on the play button (which pauses), `long` opens a second frame, `exemple`'s is hidden but kept ; its state `{ t: 1.25, paused: true, background: 'black', reference: '', aspect: '1/1', asVideo: false, values: { titre: 'Gras' }, saved: { titre: 'Sel' } }` ; back : the same frame object, black, square, paused, « 1.25 s / 4.00 s », `Gras`, « Non enregistré » ; closing a tab removes its frame.
- **Data** — two inline tabs ; one text setting `titre`.
- **Limits** — « not reloaded » is the same object in jsdom, not a browser's navigation.
</details>

### `a tab with a saved state (a reload, a reopen) : once ready, its time, play state, look and unsaved Réglages`

After a reload, a tab must come back where it was : time, pause, background, format and Réglages not yet saved.

<details><summary>Checks, data, limits</summary>

- **Checks** — green background at once ; once ready the first post is `{ type: 'anim:params', values: { titre: 'Gras' } }`, then a seek to 2 ; paused ; `Gras` in the form, « Non enregistré » ; ratio 16/9, not the animation's 1080×1920.
- **Data** — a tab state `{ t: 2, paused: true, background: 'green', reference: '', aspect: '16/9', asVideo: false, values: { titre: 'Gras' }, saved: { titre: 'Sel' } }`.
- **Limits** — `reference` and `asVideo` are not checked after the restore.
</details>

### `timeline : under the stage, one notch per image ; a drag pauses on that image and the time says it ; playing moves it`

The timeline under the stage is how people find a moment ; a drag must land on whole images, pause, and say where it is.

<details><summary>Checks, data, limits</summary>

- **Checks** — off without animation ; ready : max 4, step 1/25 ; time 1 moves it to 1 ; inputs at 2.4, 2.8, 3 → seeks 2.4 and 3 only ; paused, « 3.00 s / 4.00 s », « image 76 / 100 ».
- **Data** — one tab, 4 s at 25 i/s.
- **Limits** — the drag is three `input` events ; which seeks are skipped depends on a 30 ms wait.
</details>

### `« Rejouer » then « Comme la vidéo » at once : the stepping starts from 0, not from where the animation was`

« Rejouer » then « Comme la vidéo » at once must step from the start ; stepping from the old time would skip the beginning.

<details><summary>Checks, data, limits</summary>

- **Checks** — at 4 s « Rejouer » shows « 0.00 s / 4.00 s » at once ; « Comme la vidéo » then gives at least 3 seeks in 200 ms, the first at 0.
- **Data** — one tab, 4 s at 25 i/s.
- **Limits** — a timing bound ; the stepping itself is `test/export/export-preview.test.mjs`.
</details>
