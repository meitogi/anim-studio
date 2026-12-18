> Français : [feature-pages.fr.md](feature-pages.fr.md)

# `test/shared/feature-pages.test.mjs`

The feature pages keep one form, simple first, so each one reads the same way. Chapter : [README.md](README.md)

## `test/shared/feature-pages.test.mjs`

Text check : each folder of `docs/features/` (its two READMEs, its schema) against `docs/features/PAGE-FORMAT.md`.

### `every feature folder of docs/features follows PAGE-FORMAT.md`

A page with a missing picture, a level 1 too long or a schema whose numbered arrows differ from its steps would read wrong.

<details><summary>Checks, data, limits</summary>

- **Checks** — `docs/features/export/` exists, and no folder has a problem : slug in the map, twin link, title naming the slug, the two `##` headings in order, the picture above them, level 1 at most 60 words, level 3 folded, no emoji, flow steps equal to the schema's arrow numbers.
- **Data** — the real `docs/features/` and `features.json`.
- **Limits** — a feature with no folder is not checked ; what the words say is not judged.
</details>

### `a page off the format is named, with what is off`

Proves each rule above can fail, and says which page and which rule.

<details><summary>Checks, data, limits</summary>

- **Checks** — a made-up `export` folder (a schema with arrows `1 go`, `2 back`, a README with only `## Technical`) gives exactly eight problems, in order : no `schema.png`, no twin link, no slug in the title, headings « Technical », no picture, level 3 not folded, flow none ≠ arrows 1,2, no `README.fr.md` ; `exports` is not a feature ; a « > Design » page outside the map is skipped, inside it is checked.
- **Data** — a temporary folder written by the test.
- **Limits** — the 60-word and emoji rules are never made to fail.
</details>

### `every feature of features.json has its page`

A feature on the map with no page would show « à écrire » in the atlas ; this keeps that to a feature not yet written up.

<details><summary>Checks, data, limits</summary>

- **Checks** — the list of slugs of `features.json` whose `docs/features/<slug>/README.md` does not exist is exactly empty.
- **Data** — the real `docs/features/` and `features.json`.
- **Limits** — only the English `README.md` is looked for, not `README.fr.md` and not its content ; the form of a page is the first test's job.
</details>
