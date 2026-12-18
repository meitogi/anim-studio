# PLAN.md format

A video plan is `work/videos/<topic>/PLAN.md`. Claude writes it with the
`planifier-video` skill (`template/.claude/skills/planifier-video/SKILL.md`,
which carries the same rules for Claude) ; the server parses it
(`server/plans.mjs`, `GET /api/plans`) for the page's « Vidéos » tab, which
shows one « Créer cette animation » button per sequence.

The markers below are fixed French words, whatever language the person
speaks. Everything else in the file is free Markdown and is not parsed.

## Shape

````markdown
# Les nitrites dans la charcuterie

- Sujet : …
- Format : 16:9 · 1920×1080 · 30 images/s
- Durée : 6 min

## Charte

- Palette : …
- Polices : …

## Séquences

### S01 · 00:00–00:12 · Titre d'ouverture

- Rôle : titre
- Texte à l'écran : « … »
- Animation : …
- Mode : plein écran
- Données : …
- Dossier : animations/nitrites-s01-titre

#### Prompt

```text
Crée l'animation de la séquence S01 du plan videos/nitrites/PLAN.md …
```

### S02 · 00:40–01:05 · La molécule
…

## Notes
…
````

A complete example : `template/examples/videos/nitrites/PLAN.md`.

## What is parsed

| Element | Rule |
|---|---|
| Title | The first `# ` heading before `## Séquences`. Optional ; the folder name (`<topic>`) otherwise. |
| Sequences section | One `## Séquences` heading (`Sequences` without accent accepted). Required. It ends at the next `## ` heading or at the end of the file. |
| Sequence heading | `### <id> · <start>–<end> · <title>` : `<id>` is `S` + 2 or 3 digits, unique in the plan ; times are `M:SS`, `MM:SS` or `H:MM:SS` ; the separators are a middle dot `·` with spaces around it, and an en dash `–` (or `-`) between the times. Every `###` inside the section must have this shape. |
| Folder | A list item `- Dossier : animations/<name>` (name : letters of either case, digits, `-`, `_` ; the case is kept as written, `Dossier` and `Animations/` are read too). Optional. When `work/animations/<name>/index.html` exists, the sequence is shown as created. |
| Prompt | A `#### Prompt` heading, then (after blank lines) one fenced block opened with three or more backticks or tildes ; it ends at a line holding the same fence alone. The block's content, trimmed, is the prompt. Required, non-empty. Use `~~~` when the prompt contains backtick fences. |

Lines between those (the other `- Clé : valeur` items, free text) are for
people and for Claude ; the parser skips them.

## API

`GET /api/plans` (Origin-checked like every `/api` route) returns one entry
per `work/videos/<topic>/PLAN.md`, sorted by topic :

```json
[
  {
    "topic": "nitrites",
    "title": "Les nitrites dans la charcuterie",
    "sequences": [
      { "id": "S01", "timecode": "00:00–00:12", "title": "Titre d'ouverture",
        "prompt": "Crée l'animation …", "folder": "animations/nitrites-s01-titre", "done": false }
    ]
  },
  { "topic": "e171", "title": "e171", "sequences": [],
    "error": "Ligne 14 : titre de séquence illisible, attendu « ### S01 · 00:00–00:12 · Titre »." }
]
```

A plan that does not parse keeps its place in the list with `error` (a
French sentence naming the line), so one broken file never hides the
others. A file over 1 MB is not read : the plan is listed with an `error` saying so. `timecode` is normalised with an en
dash ; `folder` is `null` when the sequence has none.
