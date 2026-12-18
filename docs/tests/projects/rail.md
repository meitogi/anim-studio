> Français : [rail.fr.md](rail.fr.md)

# `test/projects/rail.test.mjs`

The sessions rail : two letters per session when folded, what runs, how rows move.
Chapter : [README.md](README.md)

## `test/projects/rail.test.mjs`

Screen in jsdom : `index.html` with `projects.js`, `copy.js` and `app.js` ; `fetch` answers the test's sessions and no project.

### `rail : two letters per session, never the same twice, the title as tooltip`

In the folded rail every session stays recognisable, and two never look alike.

<details><summary>Checks, data, limits</summary>

- **Checks** — the letters are `['CA','CL','PV','QE','QP','CE','C2','OK','ST']`, all different ; the tooltip is the full title, « Sans titre » for an empty one.
- **Data** — nine inline titles, from « Crée animations/essai-confetti/ : 3 s de confettis » to `''`.
- **Limits** — the expected letters hold for these nine titles only ; flat list, no project.
</details>

### `rail : « en cours » with its seconds, « attend ta réponse » for a waiting one ; the marks follow the status`

The rail says which sessions are working and which wait for the person, even ones not on screen.

<details><summary>Checks, data, limits</summary>

- **Checks** — a running row : `data-live` `running`, « en cours », « 42 s », a mark ; a waiting one : `waiting`, « attend ta réponse » ; the idle ones nothing ; a list refresh keeps the marks ; an empty status clears them.
- **Data** — four sessions ; a `status` with `since` 42 s and 5 s ago.
- **Limits** — strings are read, the mark's animation is not.
</details>

### `rail : a session a message moves slides to its place (FLIP, 200 ms ease-out) ; the others slide too ; same order, no motion`

A row that jumps to the top slides there, so the eye can follow it.

<details><summary>Checks, data, limits</summary>

- **Checks** — same order : no animation ; `[c, a, b, d]` : `c` from `translateY(80px)`, `a` and `b` from `translateY(-40px)`, to `none`, 200 ms `ease-out` ; `d` not animated.
- **Data** — `getBoundingClientRect` stubbed at 40 px per row, `animate` recorded.
- **Limits** — positions from the stub, not a layout ; the animation never plays.
</details>

### `rail : prefers-reduced-motion — the new order at once, no motion`

A person who asked their system for less motion gets none.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `prefers-reduced-motion: reduce`, `[d, a, b, c]` is shown and nothing is animated.
- **Data** — `matchMedia` answering yes.
- **Limits** — one reorder.
</details>

### `rail : a turn that starts or ends in any session fetches the list again (its place may change) ; a status with the same running sessions does not`

A session that finished in the background takes its new place without a reload, and the list is not fetched for nothing.

<details><summary>Checks, data, limits</summary>

- **Checks** — `/api/sessions` is fetched once more when b starts, not again when b waits, once more when b ends.
- **Data** — `status` messages ; `fetch` records its paths.
- **Limits** — counts fetches, not their content ; relies on a 10 ms wait.
</details>
