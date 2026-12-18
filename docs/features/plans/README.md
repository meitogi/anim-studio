> Français : [README.fr.md](README.fr.md)

# Vidéos (`plans`)

![Claude writes a video plan, work/videos/<sujet>/PLAN.md ; the plans server parses it and the Vidéos tab shows it ; « Créer cette animation » opens a new session with the sequence's prompt, which writes the animation ; once its index.html exists, the sequence shows « créée »](schema.png)

Ask Claude to plan a video : it writes a plan, cut into sequences with their timecodes. Vidéos
shows each plan, each sequence with its prompt and a « Créer cette animation » button that starts
a new session with that prompt. A sequence whose animation exists is marked « créée ».

## How it fits

### The flow

The numbers are the schema's arrows.

1. **Writes** — in a chat session, Claude follows its skill `planifier-video` : a few questions
   to click, then `work/videos/<sujet>/PLAN.md`, and the line « Plan prêt : [sujet](/videos/<sujet>/PLAN.md) ».
2. **Parsed** — the server reads every `videos/*/PLAN.md` at each request : the title, then under
   `## Séquences` one `### S01 · 00:00–00:12 · Title` per sequence, its `Dossier`
   (`animations/<nom>`) and its `#### Prompt` in a code block. A plan it cannot read is still
   listed, with the reason (and its line, when it has one).
3. **GET /api/plans** — the Vidéos tab asks for the list when it is shown, and again every 10 s
   while it stays in view in a shown browser tab ; it redraws only when something changed. « Rafraîchir » asks at once.
4. **A new session** — « Créer cette animation » opens a new session, outside any project, and
   sends the sequence's prompt as its first message. While Claude is answering in the session on
   screen, the button says to wait instead.
5. **Writes** — that session makes the animation in the sequence's folder.
6. **Exists : « créée »** — at the next read, a sequence whose `animations/<nom>/index.html`
   exists shows « créée » and « Voir l'animation › ». Nothing is stored : it is read from the disk
   each time.

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The skill `planifier-video` | Claude, in a chat session | asks, writes and edits `PLAN.md` |
| The plans server | the `app` container | parses the plans, checks which animations exist ; read only |
| The Vidéos tab | the page | the cards, the counts, the prompts to copy, the button |
| The chat | the page and the server | opens the new session and sends the prompt |

### The data

The plan is a Markdown file Claude writes and anyone can edit. The studio keeps nothing else :
« créée » is read from the folders. Shapes : [DATA.md](DATA.md), and the full format of
`PLAN.md` in `docs/PLAN-FORMAT.md`.

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/plans.mjs` — `parsePlan(text)` (throws a French message, with the line number when it has one),
  `listPlans(work)` (one entry per `videos/<sujet>/PLAN.md`, folders starting with `.` skipped,
  sorted by topic, `done` per sequence).
- `web/plans.js` — the tab : `refresh()`, `planCard()`, the busy check on `#stop`, the
  `anim:prompt` event. `web/plans.css` — its look.
- Outside the feature : the `anim:prompt` listener in `web/app.js` (sends `new`, then the prompt),
  the skill in `template/.claude/skills/planifier-video/SKILL.md`, the « Uniquement du projet en
  cours » box in `web/projects.js`, `listPlans` for pages in `web/page-bridge.js`.

### Formats

- A sequence heading : `### S<2-3 digits> · <start>–<end> · <title>` ; times from `m:ss` to
  `hh:mm:ss`, `–` or `-` between them (shown as `–`). Ids are unique in a plan.
- The folder : `- Dossier : animations/<nom>`, `<nom>` in letters (either case, kept as written), digits, `-` and `_` ;
  `-` or `*`, backticks and a final `/` accepted. A line that does not match is ignored : no folder.
- The prompt : the first code block (``` or ~~~) after `#### Prompt`, not empty.
- A `PLAN.md` over 1 MiB is listed with an error, not read.

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/plans/](../../tests/plans/README.md)
- `test/plans/plans.test.mjs` — the shipped sample plan, `~~~`, CRLF, `-` in times, the error
  messages with their line, `listPlans` (no folder, a broken plan beside a good one, `done`),
  `GET /api/plans` with a good and a foreign Origin.
- `test/chat/markdown-dom.test.mjs` — the prompt's copy button copies the exact prompt.
- `test/session-gate/drafts.test.mjs` — `anim:prompt` sends `new` then the prompt (the event is
  dispatched by the test, not by the tab).
- Not tested : the tab's drawing (counts, « créée », « Voir l'animation › », « Rafraîchir », the
  empty and error texts, the 10 s refresh), the busy note, the 1 MiB limit, two `#### Prompt` in
  one sequence (the second silently wins).

### Invariants

- The studio never writes a plan : no write route, the server only reads.
- One broken plan never hides the others.
- « créée » is never stored : it is the existence of `index.html`, read at each request.

</details>
