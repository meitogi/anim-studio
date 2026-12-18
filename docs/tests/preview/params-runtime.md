> Français : [params-runtime.fr.md](params-runtime.fr.md)

# `test/preview/params-runtime.test.mjs`

Preview — one page of the chapter.

Chapter : [README.md](README.md)

## `test/preview/params-runtime.test.mjs`

Unit : `runtime/anim-runtime.js` (`describeParams`, `mergeValues`, `applyValues`, `handleMessage`, `describe`, `serialRebuild`), with a GSAP-like stand-in timeline that records its calls.

### `params : definitions normalised — label, group, numbers, options, defaults that pass their own check`

What Claude writes in `register({ params })` is loose ; the runtime must turn it into clean settings, dropping what it cannot use.

<details><summary>Checks, data, limits</summary>

- **Checks** — six keys in order ; `taille` `{ type: 'number', label: 'Taille', group: 'Texte', min: 40, max: 160, value: 90 }` ; colour lower-cased `#1f6f5c` ; options `gauche` / « Par la gauche », `fondu`, the number 3 ; odd entries : unknown type, empty list and `null` dropped, a default below min → 5, `red` → `#000000`, `oui` → false ; `describeParams(undefined)` is `{}`.
- **Data** — the six shared definitions (`DEFS`) and an inline odd set.
- **Limits** — the output only ; drawing them is `params-dom.test.mjs`.
</details>

### `params : saved values merged over the defaults ; unknown keys and wrong types ignored`

A saved `params.json` can be old or hand-edited ; a bad value must fall back to the default, never break the animation.

<details><summary>Checks, data, limits</summary>

- **Checks** — no values → the defaults ; valid values kept, `#FFF` → `#ffffff`, unknown key `autre` dropped ; wrong types (`12` for text, `'120'` for a number, `null`, `blue`, `haut`, `'false'`) → the defaults ; 999 → 160 ; Infinity → 90 ; an array or `null` → the defaults.
- **Data** — the six definitions and literal value sets.
- **Limits** — NaN and negative numbers are not tried.
</details>

### `rebuild : the first build starts at 0 and plays ; a change keeps the time and the play state`

Changing a setting rebuilds the animation ; it must stay at the same moment and keep playing or paused, not jump back to 0.

<details><summary>Checks, data, limits</summary>

- **Checks** — first build : calls build, pause, seek 0, play, duration 4 ; at 1.2 s playing, new values → kill, build, pause, seek 1.2, play, reply `anim:info` with the merged values ; paused at 0.7 → kill, build, pause, seek 0.7, no play.
- **Data** — the stand-in timeline ; the six definitions.
- **Limits** — the stand-in's time moves only when the test moves it ; GSAP's own time is not run.
</details>

### `rebuild : the time is clamped to a shorter new duration ; a declared duration wins over the timeline's`

A setting can shorten the animation ; the time must then land inside it, and a declared duration wins over the timeline's.

<details><summary>Checks, data, limits</summary>

- **Checks** — declared 3 s over a 10 s timeline → duration 3 ; at 9 s a rebuild seeks 3.
- **Data** — a declared duration 3, a 10 s timeline.
- **Limits** — a shorter timeline with no declared duration is not tried.
</details>

### `rebuild : one at a time, the latest values win, nothing in between is built`

Dragging a slider sends many changes ; the animation must build the latest one, not every value in between.

<details><summary>Checks, data, limits</summary>

- **Checks** — three rebuilds `A`, `B`, `C` in a row : the first and third calls return the same promise ; builds made : `A`, `C` ; final `titre` `C`.
- **Data** — the stand-in timeline.
- **Limits** — a change arriving after the first build ends is not tried.
</details>

### `rebuild : a build that throws answers anim:error`

A setting that breaks `build()` must be reported to the page, not leave Aperçu silent.

<details><summary>Checks, data, limits</summary>

- **Checks** — a build throwing « pas de police » → `{ type: 'anim:error', message: 'pas de police' }`.
- **Data** — the stand-in, its build replaced by one that throws.
- **Limits** — a build returning a rejected promise is not tried.
</details>

### `applyValues : a timeline without time() / paused() uses the runtime's own time and play state`

Not every animation uses GSAP ; with a bare timeline the runtime must keep the time itself.

<details><summary>Checks, data, limits</summary>

- **Checks** — after a seek to 1.5, a rebuild calls pause then seek 1.5.
- **Data** — an inline timeline with only seek, pause and play ; duration 2.
- **Limits** — the play state after a rebuild while playing is not checked.
</details>

### `runtime 1 : register({ timeline }) answers as before ; anim:params is ignored`

Animations made before the Réglages existed must keep working as they did.

<details><summary>Checks, data, limits</summary>

- **Checks** — `anim:info` → `{ type: 'anim:info', duration: 2, fps: 30, width: 1920, height: 1080, background: 'transparent', params: {}, values: {} }` ; `anim:params` → null, no timeline call ; play at 1 → seek 1, play.
- **Data** — a context built by hand with a recording timeline.
- **Limits** — `register({ timeline })` itself is not called.
</details>

### `messages before the first build are not answered`

Before the first build there is nothing to describe ; answering would give the page a wrong length or size.

<details><summary>Checks, data, limits</summary>

- **Checks** — `anim:info` before any build → null.
- **Data** — a context never built.
- **Limits** — only `anim:info` is tried before the first build.
</details>

### `seek lets a GSAP timeline run its onUpdate (GSAP suppresses events unless the 2nd argument is false)`

Animations that draw in GSAP's `onUpdate` would show stale pictures on a seek if events stayed suppressed.

<details><summary>Checks, data, limits</summary>

- **Checks** — seek to 4 answers `anim:frame` after a seek with `false` as second argument (drawn at 4) ; play at 2 draws at 2.
- **Data** — an inline timeline that draws only when `suppressEvents === false` ; `capture` returns `'bitmap'`.
- **Limits** — the stand-in encodes GSAP's rule as the test reads it ; GSAP itself is not run.
</details>

### `poster : the thumbnail's second, kept when declared, clamped to the duration, absent otherwise`

The gallery's thumbnail is taken at the « poster » second ; a bad value must not give a picture past the end.

<details><summary>Checks, data, limits</summary>

- **Checks** — poster 1.5 kept, 0 kept, 9 on a 4 s animation → 4 ; `undefined`, -1, `'2'`, NaN → no poster ; a built animation with poster 2 answers `poster: 2`.
- **Data** — inline options ; a 3 s stand-in timeline.
- **Limits** — the clamp is not exercised through a build.
</details>

### `applyValues : a GSAP-like timeline (a thenable that resolves only at its end) is used as it is, not awaited`

A GSAP timeline is « thenable » and resolves only at its end ; awaiting it would freeze Aperçu for the whole animation.

<details><summary>Checks, data, limits</summary>

- **Checks** — `applyValues` ends within 1 s with a thenable that never resolves ; the timeline is that object, duration 2, calls pause, seek 0, play ; an async build returning a plain object sets it as the timeline.
- **Data** — an inline `then() {}` object and a plain object.
- **Limits** — the 1 s bound is a timing race ; GSAP's own timeline is not used.
</details>
