> Français : [README.fr.md](README.fr.md)

# Examples (`examples`)

![At each start, the studio reads the examples shipped in its image, skips what delivered.json already lists, copies the animations to work/animations/, the conversations to claude/projects/-work/ and the « Exemples » project to work/projects/exemples/, then notes what it copied](schema.png)

A fresh studio already holds a sample animation, thirteen showcase animations in the Galerie, and
the nine conversations that made them, in the project « Exemples » of the rail. They are readable
without a token. Each is delivered once : deleted, it does not come back.

## How it fits

### The flow

The numbers are the schema's arrows. It all happens when the studio starts, before the page opens.

1. **Reads** — the server reads what the image ships : the sample `exemple`, the showcase in
   `template/examples/` (animations, conversations, the « Exemples » project).
2. **Skips what it lists** — `work/.anim-studio/delivered.json` lists every example already
   delivered once. Those are never copied again, whether you kept, changed or deleted them.
3. **Animations** — each new one is copied to `work/animations/<name>/`, only when no folder has
   that name : an animation of yours is never overwritten.
4. **Conversations** — each new one is copied to Claude's home as a transcript. Its date is set
   so that the rail shows them in the showcase's order, V1 on top. Without Claude's home, they wait
   for a later start.
5. **The project** — the first time, `work/projects/exemples/` is made with its title « Exemples », unless a
   folder of that name exists (then it is kept as it is) ;
   later, newly delivered conversations and animations are added to its lists. A project you
   deleted is not made again : its new conversations come « Sans projet ».
6. **Notes what it copied** — the new keys go into `delivered.json`, with their time.

Opening one of these conversations shows « C’est un exemple livré avec le studio. » in place of
the prompt box, with « Refaire cet exemple » : a new session starts with the same first prompt,
ready to edit (that notice is `session-gate`'s).

### The parts

| Part | Where it runs | What it does |
|---|---|---|
| The examples in the image | `template/examples/`, `template/animations/exemple/` | what can be delivered |
| The delivery | the `app` container, at start | copies what was never delivered, notes it |
| The rail | the page | marks those sessions `example`, from `delivered.json` |
| The transcript cleaner | the maintainer's machine, by hand | keeps only the messages of a real conversation before it ships |

### The data

The one record is `delivered.json` : a key per animation, conversation and project delivered,
with its time. Everything else is a copy the user owns. Shapes : [DATA.md](DATA.md).

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

### Files

- `server/examples.mjs` — `deliverExamples({ work, template, claude, log })` : its `take()`
  copies a key only when `delivered.json` does not list it and the destination does not exist ;
  ranks the conversations by the shipped `project.json` ; logs `bootstrap : examples delivered (…)`.
- `template/examples/` — `animations/` (13 folders, each with `index.html`, `meta.json`,
  `CREDITS.md`), `sessions/` (9 transcripts), `projects/exemples/` (`project.json`, `CLAUDE.md`),
  `videos/nitrites/PLAN.md` (shipped, but not delivered : no code copies it).
- `scripts/clean-transcript.mjs` — run by hand : keeps the `user` and `assistant` records and
  the compact boundaries of a transcript, and links each kept record to its nearest kept parent.
- Outside the feature : `bootstrapWork()` in `server/server.mjs` calls the delivery at start ;
  `railSessions()` in `server/sessions.mjs` sets the `example` flag ; `web/gate.js` shows the notice.

### Formats

- `delivered.json`, the copies and their dates : [DATA.md](DATA.md).

### Tests

- The test book, each test explained (why, what it checks, its limits) : [tests/examples/](../../tests/examples/README.md)
- `test/examples/examples.test.mjs` — a fresh studio gets everything once ; deleted stays
  deleted ; a changed example is never overwritten ; a newer image delivers only what is new ; a
  deleted project is not made again ; an older install is merged into ; no Claude home.
- `test/examples/examples-shipped.test.mjs` — the shipped content : no token, name, e-mail, host
  or path ; transcripts cleaned ; the project lists every conversation and animation.
- `test/projects/rail-order.test.mjs` — the showcase's order in the rail, V1 on top.
- `test/session-gate/rule.test.mjs`, `gate-page.test.mjs` — the `example` flag and « Refaire cet exemple ».
- Not tested : `scripts/clean-transcript.mjs` ; a delivery of the real 13 folders with their
  assets (the tests use a fixture template).

### Invariants

- A key in `delivered.json` is never copied again ; a destination that exists is never overwritten.
- After creating it, the delivery only adds new items to the project's lists : its title, its moves and tags stay yours.
- `delivered.json` is written only when something was delivered.

</details>
