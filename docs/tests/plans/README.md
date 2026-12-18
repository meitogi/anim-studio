> Français : [README.fr.md](README.fr.md)

# Plans — the tests (`test/plans/`)

These tests keep a video's `PLAN.md` readable by the studio : every sequence found with its
timecode, folder and prompt, a broken plan explained in French with its line, and the list served
to the page. Unit tests on `server/plans.mjs`, and one in-process server ; the sample is the plan
shipped in `template/examples/`.

Feature page : [plans](../../features/plans/README.md) · The book : [README.md](../README.md)

## `test/plans/plans.test.mjs`

Unit and in-process server : `parsePlan` and `listPlans` of `server/plans.mjs` on the shipped
`template/examples/videos/nitrites/PLAN.md` and on inline texts, then `GET /api/plans` of
`server/server.mjs` on a temporary `work/`.

### `the sample plan parses : every sequence with its id, timecode, title, folder and full prompt`

The plan shipped as an example must give the studio its five sequences, each with the whole prompt
Claude will receive.

<details><summary>Checks, data, limits</summary>

- **Checks** — the title is `Les nitrites dans la charcuterie`, the ids exactly `S01`…`S05` ; S04 has
  timecode `02:30–02:50`, title `Dose journalière admissible`, folder `animations/nitrites-s04-dja` ;
  its prompt starts with `Crée l'animation de la séquence S04 du plan videos/nitrites/PLAN.md`, ends
  with `pose-moi la question avec AskUserQuestion plutôt que de deviner.`, keeps a line break inside
  `affiche « [À VÉRIFIER] » à la place de` / `chaque chiffre`, and holds no code fence.
- **Data** — the shipped `template/examples/videos/nitrites/PLAN.md`.
- **Limits** — the expected strings are the sample's own words : rewording the sample breaks the
  test ; only S04 is checked in full.
</details>

### `format details : ~~~ fences, hyphen between times, H:MM:SS, CRLF, sections after the sequences`

A plan written by hand or on Windows must still be read : other fences, hours, CRLF, notes after
the sequences.

<details><summary>Checks, data, limits</summary>

- **Checks** — exactly one sequence `{ id: 'S10', timecode: '1:02:03–1:02:30', title: 'Long',
  folder: 'animations/essai-long', prompt: 'Avec un bloc :\n```js\nx()\n```' }` : the hyphen became
  an en dash, the inner fence is kept ; `### S99` under `## Notes` is not a sequence.
- **Data** — an inline plan joined with `\r\n`, its prompt in a `~~~` fence holding a ```` ```js ````
  block.
- **Limits** — one section after the sequences (`## Notes`) is tried.
</details>

### `folder : the case is kept as written, « Dossier » and « Animations/ » included`

A folder named with capitals in the plan must reach the studio as written, not lowercased, or its animation would be looked for under another name.

<details><summary>Checks, data, limits</summary>

- **Checks** — the folder of the first sequence is exactly `Animations/Intro_V2` : the `DOSSIER` label in capitals is read, the backticks and the trailing slash are dropped, the case is kept.
- **Data** — an inline plan of one sequence, `` - DOSSIER : `Animations/Intro_V2/` ``, a prompt `x`.
- **Limits** — only the folder is asserted, not the other fields of the sequence ; one spelling of the label.
</details>

### `malformed plans : a readable French error naming the line`

When Claude writes a plan the studio cannot read, the error must say in French which line to fix.

<details><summary>Checks, data, limits</summary>

- **Checks** — the S02 heading without timecode throws exactly
  `Ligne 13 : titre de séquence illisible, attendu « ### S01 · 00:00–00:12 · Titre ».` ; no
  `## Séquences`, no sequence, no `#### Prompt`, a prompt with no code block, an unclosed fence, an
  empty prompt and a repeated `S01` each throw their message, three of them with their line.
- **Data** — `MALFORMED` and short inline plans.
- **Limits** — each case pins its own message only, some by a fragment.
</details>

### `listPlans : a broken plan is listed with its error next to a good one ; done follows the folder`

The plans list must show a broken plan with its error rather than hide it, and mark a sequence done
once its animation exists.

<details><summary>Checks, data, limits</summary>

- **Checks** — no `videos/` → `[]` ; with `nitrites` (good), `e171` (broken), `brouillon` (no
  `PLAN.md`) and `.cache` (hidden), the topics are exactly `e171`, `nitrites` ; `e171` has title
  `e171`, an error starting `Ligne 13 :`, no sequences ; `nitrites` has no error and `done` exactly
  `[false, true, false, false, false]`.
- **Data** — a temporary `work/` ; `animations/nitrites-s02-molecule/index.html` makes S02 done.
- **Limits** — a sequence folder without `index.html` is not tried.
</details>

### `GET /api/plans : Origin-checked, JSON from WORK_DIR`

The page must get the plans of your `work/`, and another website must not.

<details><summary>Checks, data, limits</summary>

- **Checks** — same origin → 200, the first plan's topic `nitrites` with 5 sequences ; origin
  `http://evil.example` → 403 ; host `evil.example` → 403.
- **Data** — `WORK_DIR` set to a temporary folder holding the sample ; `server.mjs` imported fresh
  with `?plans`.
- **Limits** — `WORK_DIR` is never restored ; only the first plan is read.
</details>
