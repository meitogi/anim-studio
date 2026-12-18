> Français : [params-dom.fr.md](params-dom.fr.md)

# `test/preview/params-dom.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/params-dom.test.mjs`

Screen in jsdom : the real `index.html` with `web/params.js` (and `web/preview.js` for the last test) ; `post`, `state` and `fetch` stubbed ; seven definitions from `describeParams` (six types, `text` twice), and saved values.

### `réglages : nothing open, then waiting, then the form for every type with its labels, bounds, options and the loaded values`

Réglages builds its form from what the animation declares ; each type needs the right field, bounds and saved value, or the user edits the wrong thing.

<details><summary>Checks, data, limits</summary>

- **Checks** — nothing open → « Ouvre une animation », save and body hidden ; opening → « En attente » ; ready → groups `Texte`, `Couleurs`, `Mouvement` (and one without) ; `taille` a number 40–160 step 2 at 120 ; `opacite` a range 0.2–1 at 0.5 showing `0,5` ; `bande` a colour `#ff0000` ; `entree` a list with `3` selected ; `point` an unchecked box ; « Enregistré », save off, nothing posted.
- **Data** — the seven definitions and the saved values `{ titre: 'Sel', taille: 120, opacite: 0.5, … }`.
- **Limits** — jsdom's own widgets are read back, not a browser's ; the ungrouped field is checked only as a first fieldset without legend, not its own input.
</details>

### `réglages : each change posts anim:params with every value, typed ; the section says « non enregistré »`

Each change must reach the animation at once, with every value in its type, and the section must show it is not saved yet.

<details><summary>Checks, data, limits</summary>

- **Checks** — opacity 0.75 → `{ type: 'anim:params', values: { …, opacite: 0.75 } }` and `0,75` shown ; after five more changes, 6 posts and the last values `{ titre: 'Sucre', taille: 100, opacite: 0.75, bande: '#00ff00', entree: 'fondu', point: true, libre: '' }` ; the list's `3` is posted as the number 3 ; an emptied number posts nothing ; « Non enregistré … export vidéo utilise les valeurs affichées », save on.
- **Data** — the same definitions ; changes set by `.value` / `.checked` and an `input` event.
- **Limits** — only `input` events are sent, never `change`.
</details>

### `réglages : Enregistrer PUTs the values on screen, then the section is clean ; the defaults button posts the defaults`

« Enregistrer » must save what is on screen for the right animation ; the defaults button must really put the defaults back.

<details><summary>Checks, data, limits</summary>

- **Checks** — one PUT to `/api/animations/nitrites%20titre/params`, `application/json`, the values with `titre: 'Sucre'` ; « Enregistré », not dirty ; defaults → `{ titre: 'Nitrites', taille: 90, opacite: 0.8, bande: '#1f6f5c', entree: 'gauche', point: true, libre: '' }` posted and shown, its button off, « Non enregistré ».
- **Data** — an animation named `nitrites titre` (a space, to be encoded) ; a `fetch` stub answering 200.
- **Limits** — the save waits one tick ; the real route is `params-api.test.mjs`.
</details>

### `réglages : a refused save says so ; an animation without params gets the sentence`

A failed save must be said, not look saved ; an animation without settings must say so instead of an empty box.

<details><summary>Checks, data, limits</summary>

- **Checks** — a 404 answer → exactly « L'enregistrement a échoué : HTTP 404 » ; an animation with no definitions → « Aucun pour cette animation. », the « ask Claude » line shown, body hidden, fold off, form empty, save hidden.
- **Data** — animations `a` and `ancienne` ; `fetch` answering `{ ok: false, status: 404 }`.
- **Limits** — a network error (rejected fetch) is not tried ; the help link's target is not checked.
</details>

### `réglages : the header folds the section, and the next page load remembers it`

Folding Réglages frees room under the stage ; the choice must stay folded at the next visit.

<details><summary>Checks, data, limits</summary>

- **Checks** — the header click hides the body, `aria-expanded="false"`, save still visible, `anim-studio.paramsFolded` = `'1'` ; a new page with that value starts folded, a click unfolds and stores `'0'`.
- **Data** — the jsdom localStorage ; a second window seeded with the first one's value.
- **Limits** — the reload is a new window, not the same origin reloaded ; blocked storage is not tried.
</details>

### `index.html : Réglages is a section of Aperçu, not a tab, with its stylesheet and script`

Réglages lives inside Aperçu, not in a tab of its own ; the page must load its style and script.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `.tabs [data-tab]`, no `#preview-select`, no `[data-panel="params"]` ; `#params-form` inside the Aperçu section ; `/params.css` linked, `/params.js` loaded as a module.
- **Data** — `web/index.html` parsed as text, no script run.
- **Limits** — markup only : whether the style or script works is not checked here.
</details>

### `preview.js relays the animation's anim:ready to Réglages, and its post() reaches the preview frame`

The form must fill only from the animation's own frame, and its changes must reach that frame, not any other window.

<details><summary>Checks, data, limits</summary>

- **Checks** — a ready message from `http://evil.example` leaves the form empty ; from `http://127.0.0.1:26301` it fills `titre` with `Sel` ; changing to `Gras` posts `[{ type: 'anim:params', values: { …, titre: 'Gras' } }, 'http://127.0.0.1:26301']` to the frame ; an `anim:info` keeps `Gras` ; an `anim:error` « build a échoué » is shown in the section.
- **Data** — the real `web/preview.js` and `web/params.js` in one window ; the frame of `index.html` with its `postMessage` recorded.
- **Limits** — the frame's `postMessage` is a recorder ; one foreign origin only.
</details>
