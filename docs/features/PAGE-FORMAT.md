> Français : [PAGE-FORMAT.fr.md](PAGE-FORMAT.fr.md)

# A feature's page

Every feature of [features.json](features.json) gets one folder, `docs/features/<slug>/`, read in
three levels : **simple** (30 s), **how it fits** (a few minutes), **technical** (for the one who
changes it). The Markdown is the content ; a nicer form may render it later, from the same files.
Example : [export/](export/README.md). `test/shared/feature-pages.test.mjs` checks the shape below.

## The folder

| File | What |
|---|---|
| `README.md` | the page, in English |
| `README.fr.md` | the same page in French, kept in step |
| `schema.excalidraw` | the one picture, editable in excalidraw.com |
| `schema.png` | its dark export, @2x (the diagram skill's `export.mjs`) |
| `DATA.md` | what the feature keeps and passes, when it has any — English only |

## The page

```markdown
> Français : [README.fr.md](README.fr.md)

# <Screen name> (`<slug>`)

![<the picture, said in one sentence>](schema.png)

<Level 1 : 2-3 sentences, 60 words at most. What the user does, what comes out, where it lands.>

## How it fits

### The flow
1. **<Step>** — <what happens>. (one item per numbered arrow of the schema, same order)

### The parts
| Part | Where it runs | What it does |

### The data
<2-3 lines> Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files
### Formats
### Tests
### Invariants

</details>
```

French headings, same places : `## Comment ça s'imbrique` (`### Le déroulé`, `### Les pièces`,
`### Les données`), `## Technique`, `<summary>Fichiers, fonctions, formats, tests</summary>`
(`### Fichiers`, `### Formats`, `### Tests`, `### Invariants`). A sub-heading with nothing to say
is left out ; the two `##` headings and the `<details>` never are.

- **Level 1 has no heading** : title, picture, sentences. Nothing else above `## How it fits`.
- **Only level 3 is folded.** Levels 1 and 2 are never hidden.
- **Files and functions in backticks, not links** : a link rots at the first move, a name is
  found by search. [README.md](README.md) already links every file of a feature.
- **Words of the screen** as the screen writes them (« Exporter », Aperçu) — see
  [GLOSSARY.md](GLOSSARY.md). **No icon, no emoji in the `.md`** : pictures go in the schema.
- **Tests** : name the files under `test/` and say what is not tested.
- About 100 lines per language at most ; longer means the feature is two.

## The schema

One Excalidraw picture per feature, 8 boxes at most, made with the diagram skill (re-read its
`KNOWLEDGE.md`). It serves levels 1 and 2 at once :

- **Arrows carry their step number first** : `1 a job`, `2 opens it`… — the numbers of « The
  flow ». The HTML forms animate the flow in this order.
- Box colours by role : blue a screen, green a process, pink the server, yellow a file or data,
  dashed the other way. The code name under a box, in mono, grey.
- **Icons as badges** on a box's corner, from Lucide (ISC), Tabler (MIT) or Simple Icons (CC0),
  the licence written in the picture's corner.
- Labels in English with the screen's French words in « » ; Latin-1 only (the PNG has no other
  glyphs).
- A picture that is not one sequence (reasons that meet, two separate paths) leaves its arrows
  unnumbered, and the page has no flow list.

A **design page** of something not built yet (`core-split/`) is not a feature of the map : its
`README.md` says `> Design, …` on a quote line, and the test skips it until it becomes one.

## DATA.md

Three parts, each thing a small table (field, type, meaning) and one example :

- `## Kept` — on disk, in the browser, in a server's memory : where, written by, lifetime.
- `## In the page's memory` — what lives only while the page is open, when it matters.
- `## Passed` — messages and HTTP : direction, shape, the answers and errors.
