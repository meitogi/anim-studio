> Français : [queue.fr.md](queue.fr.md)

# `test/export/queue.test.mjs`

Export — one page of the chapter.

Chapter : [README.md](README.md)

## `test/export/queue.test.mjs`

Screen in jsdom : the real `index.html` with `web/export.js` and `web/queue.js` ; `encodeJob` is a promise per job the test resolves, rejects or aborts ; `save`, `notify`, `fileName`, `size`, `warning` and the preview state are stubs.

### `export bar : « Exporter » hands the job to the queue at once, with the values and background on screen`

« Exporter » must give the hand back at once and export exactly what is on screen : format, rate, Réglages values, background.

<details><summary>Checks, data, limits</summary>

- **Checks** — WebM click → job `{ name: 'exemple', format: 'webm', fps: 30, blur: 0, values: { title: 'Bonjour' }, fill: null, toDisk: false }`, status « exemple.webm ajouté aux exports : tu peux continuer pendant l'encodage. », « Voir les exports » shown ; MP4 on a green background → fill `#00b140` ; 60 chosen → fps 60.
- **Data** — a preview stub : `exemple`, 2 s at 30 i/s, values `{ title: 'Bonjour' }`.
- **Limits** — the job is caught as an event, never run.
</details>

### `export bar : « Flou de mouvement » says what it costs and goes with the job`

Motion blur multiplies the export time ; the bar must say so before you wait, and the job must carry the choice.

<details><summary>Checks, data, limits</summary>

- **Checks** — options « Sans flou », « Flou léger ×4 », « Flou fort ×8 », « Flou film ×32 (lent) », title mentions 180° ; ×8 → « Flou de mouvement ×8 : l'export prend environ 8 fois plus de temps. » ; ×4 then « Exporter » → job blur 4 and the two sentences joined ; back to none clears the status.
- **Data** — the preview stub.
- **Limits** — the cost sentence is compared as text ; the real slowdown is not measured.
</details>

### `export bar : the arrow opens « Exporter et télécharger », Esc closes it, the choice queues a download`

The arrow's « Exporter et télécharger » must be reachable by keyboard and queue a download instead of a file in `work/`.

<details><summary>Checks, data, limits</summary>

- **Checks** — the arrow opens the menu (`aria-expanded="true"`, focus on the item) ; Escape closes it and gives the focus back ; choosing it in MP4 queues `['mp4', true, '#000']` (format, to disk, fill).
- **Data** — the preview stub, default checkerboard background.
- **Limits** — the black fill is checked for the checkerboard only ; Escape is sent to the document.
</details>

### `export bar : a format the browser cannot encode is said on the bar, nothing is queued`

A browser that cannot encode the format must say it on the bar, rather than queue a job that will fail.

<details><summary>Checks, data, limits</summary>

- **Checks** — with MP4 and `unsupported()` returning « Ce navigateur ne sait pas encoder en H.264… », « Exporter » queues nothing and the status says « ne sait pas encoder en H.264 ».
- **Data** — the `unsupported` stub.
- **Limits** — the real codec probe is not run.
</details>

### `queue : jobs run one at a time in order ; each ends saved with its line, « Télécharger » and a notification`

Two videos encoding at once would choke the browser ; the queue runs them in order and says where each one landed.

<details><summary>Checks, data, limits</summary>

- **Checks** — two jobs : one encode started, counter `2` ; at 42 % rows (newest first) `nitrites` « En attente », `exemple` « 42 % » ; done : saved as `exemple.webm` `video/webm`, row « Terminé », text `Enregistré dans /work/exports/exemple.webm · 2,0 s · 2 ko · en N,N s`, link `/api/files/raw?path=exports%2Fexemple.webm&download=1`, counter `1`, notification « Export terminé : exemple.webm » ; after the second the counter hides.
- **Data** — two jobs ; a one-byte Blob `video/webm` ; tab not in front.
- **Limits** — the encoder is replaced ; the 2,0 s comes from the stub's duration, not the file.
</details>

### `queue : the end of a job shows a toast ; the desktop notification only when the tab is not in front`

When you are looking at the studio, a small notice is enough ; a desktop notification only when the tab is behind.

<details><summary>Checks, data, limits</summary>

- **Checks** — tab in front : no notification, one toast « Export terminé : exemple.webm » in a `role="status"` area ; its link opens the exports popover and removes it ; a failed job → toast « Export échoué : casse.webm », class `failed`, closed by its button.
- **Data** — `document.hasFocus()` true ; a second job rejected with `boom`.
- **Limits** — how long a toast stays is not checked.
</details>

### `queue : a taken name comes back from the server as name-2 : the row, the link and the toast say so`

The server never overwrites a video ; when it renames one, every line of the page must give the real name.

<details><summary>Checks, data, limits</summary>

- **Checks** — save asked for `exemple-flou4.mp4` `video/mp4` ; the row says `Enregistré dans /work/exports/exemple-flou4-2.mp4 · `, the link downloads `exemple-flou4-2.mp4`, the toast says « Export terminé : exemple-flou4-2.mp4 ».
- **Data** — a `save` stub answering `exemple-flou4-2.mp4` ; blur 4.
- **Limits** — the rename is the stub's ; the server's own rule is in `test/gallery/gallery.test.mjs`.
</details>

### `queue : « Annuler » drops a waiting job, stops the running one ; the next starts, no notification`

« Annuler » must really stop work : a waiting job never starts, a running one is aborted, and the next one goes.

<details><summary>Checks, data, limits</summary>

- **Checks** — jobs `a`, `b`, `c` : cancelling `b` shows « Annulé » ; cancelling `a` aborts its signal ; rows `c` running, `b` and `a` cancelled ; encodes started : `a`, `c` only ; no notification ; « Retirer de la liste » on `a` leaves `c`, `b`.
- **Data** — three jobs ; `encodeJob` rejects on its abort signal.
- **Limits** — the abort reaches the stub, not a real encoder.
</details>

### `queue : « Exporter et télécharger » downloads when done ; a failure says it and notifies`

A download job must end as a file in Downloads ; a failure must say why, and a failed save must still leave the video downloadable.

<details><summary>Checks, data, limits</summary>

- **Checks** — download job → one download `exemple.mp4` from `blob:http://127.0.0.1:26300/1`, nothing saved, row « exemple.mp4 téléchargé · 2,0 s · … » ; rejected `casse` → row « Échoué », « L'export a échoué : boom », notification « Export échoué : casse.webm » ; save failing → « L'enregistrement dans /work a échoué (HTTP 500) : la vidéo reste téléchargeable. » with the link visible.
- **Data** — an object-URL stub ; the anchor's click recorded.
- **Limits** — the browser's own save is not run ; the failure is the stub's `Error('boom')`.
</details>

### `queue : a blurred job says « flou ×N » on its line and hands its blur to the encoder`

Each line of the queue must say how its video is made, and the blur chosen must reach the encoder.

<details><summary>Checks, data, limits</summary>

- **Checks** — lines « MP4 · 60 i/s · à télécharger » and « WebM · 30 i/s · flou ×4 » ; the job's blur is 4.
- **Data** — two jobs.
- **Limits** — `encodeJob()` is replaced here ; the next entry runs the real one.
</details>

### `queue : the page's own encodeJob() hands the job's blur, fill and frame rate to encode()`

The blur chosen in the bar must reach the encoder : a job that dropped it would export sharp frames under a « flou ×4 » line.

<details><summary>Checks, data, limits</summary>

- **Checks** — the page's real `encodeJob()` makes its hidden frame (`iframe.export-frame`, `…/animations/nitrites/`) ; once the frame says `anim:ready`, `encode()` is called once with format `webm`, info `{ duration: 2, fps: 30, width: 1920, height: 1080 }` (the job's 30 i/s over the frame's 60), fill `#00b140`, blur 4, and a `frame` function.
- **Data** — one job with fps 30, blur 4, fill `#00b140` ; `encode()` is a recorder ; the frame's `anim:ready` is a message sent from the preview origin.
- **Limits** — the frame is an empty jsdom iframe and `encode()` a recorder : nothing is encoded, `frameAt` is not called.
</details>

### `queue : the header popover opens and closes (button, Esc, a click outside)`

The exports list must open from the header and from Aperçu, and close the usual ways.

<details><summary>Checks, data, limits</summary>

- **Checks** — the header button opens it (`aria-expanded="true"`) ; Escape closes it ; a click on the messages closes it ; « Voir les exports » in Aperçu opens it ; the button is not inside the menu.
- **Data** — an empty queue.
- **Limits** — « outside » is one click on the messages ; placement is a DOM check, not layout.
</details>

### `export : the frame check sentences`

A video of identical or empty frames is usually a broken animation ; the warning must say it in words, and only then.

<details><summary>Checks, data, limits</summary>

- **Checks** — `warning(check, 60)` : nothing for a normal clip ; « toutes les images sont identiques » for a still one ; « toutes les images sont vides » ; exactly « Attention : 40 images sur 60 sont vides (image vide à 1,0 s). » ; nothing for 10 empty out of 60.
- **Data** — check objects written inline, 60 frames.
- **Limits** — the frame check that builds those objects is not run ; the threshold between 10 and 40 is not located.
</details>

### `« Exporter » : the job is queued whatever the motion setting ; the chip flies only without reduced motion, the counter pulses`

Someone who asked for reduced motion must not see the flying chip, and the job must be queued either way.

<details><summary>Checks, data, limits</summary>

- **Checks** — for reduced motion off and on : the row `exemple` and one encode ; animations `['export-flight', 'export-pulse']`, or only `['export-pulse']` when reduced ; the flying chip is gone after.
- **Data** — `matchMedia` and `Element.animate` stubs ; button rectangles set by hand.
- **Limits** — the job comes from the event, not a click ; the chip's path is not checked.
</details>

### `queue : leaving the page while a video encodes gets the browser's warning, not once it is done`

Closing the tab mid-encode loses the video ; the browser must ask first, and only while one is encoding.

<details><summary>Checks, data, limits</summary>

- **Checks** — `beforeunload` not prevented with no job ; prevented while a job runs ; not prevented once it is done.
- **Data** — one job.
- **Limits** — jsdom shows no dialog : only `defaultPrevented` is read.
</details>
