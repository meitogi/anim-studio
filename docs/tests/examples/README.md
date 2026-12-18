> Français : [README.fr.md](README.fr.md)

# Examples — the tests (`test/examples/`)

These tests guard the examples every studio receives : delivered once, never brought back after you
delete them, never written over your changes, and free of anything of the machine that made them.
Unit tests : `server/examples.mjs` on temporary folders, and a scan of the shipped
`template/examples/`.

Feature page : [examples](../../features/examples/README.md) · The book : [README.md](../README.md)

## `test/examples/examples.test.mjs`

Unit : `deliverExamples` of `server/examples.mjs` on a temporary template (the sample, two showcase
animations `un` and `deux`, sessions A and B, the project « Exemples »), `work/` and Claude home,
with a clock that moves 60 s per run.

### `fresh studio : the sample, the showcase animations, their conversations and the project, once`

A new studio must open with the examples, their conversations and the « Exemples » project — and
only once.

<details><summary>Checks, data, limits</summary>

- **Checks** — the run returns exactly the 3 animations, the 2 sessions and `projects/exemples` ;
  the files hold `sample`, `un`, `a\n` ; the project has title `Exemples`, sessions `[A, B]`,
  animations `[un, deux]`, `CLAUDE.md` `# Projet` ; no `videos/` delivered ; session A is newer than
  B ; `delivered.json` holds 6 keys ; a second run returns `[]`.
- **Data** — the fixture ; `examples/videos/nitrites/PLAN.md` is there to be left out.
- **Limits** — « newest on top of the rail » rests on the injected clock.
</details>

### `deleted by the person = never comes back : the sample, an animation, a session, the project`

An example you deleted must stay deleted, or the studio would keep putting back what you cleaned up.

<details><summary>Checks, data, limits</summary>

- **Checks** — after deleting `animations/exemple`, `animations/un`, the project and session A, the
  next run returns `[]` and none of them is back.
- **Data** — the fixture after one run.
- **Limits** — session B and `deux` stay, so their case is not shown.
</details>

### `a changed example is never overwritten, even when the image ships a new version of it`

Your changes to an example must survive an update of the studio that ships a new version of it.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `un` changed to `changed by the person` and session A to `a\ncontinued\n`, and a
  template shipping `un v2`, `a v2\n`, `sample v2`, the run returns `[]`, your texts stay, the sample
  stays `sample`.
- **Data** — the fixture after one run, the template rewritten.
- **Limits** — a project changed on both sides is in a later test.
</details>

### `a later version with one more example delivers only that one, appended to the project as the person left it`

An update with a new example must add it without undoing how you renamed or reorganised the project.

<details><summary>Checks, data, limits</summary>

- **Checks** — after you rename the project `Mes exemples`, keep only session A, add `perso` and
  delete `deux`, a template with `trois` and session C delivers exactly `animations/trois` and
  `sessions/C` ; the project has title `Mes exemples`, sessions `[A, C]`, animations
  `[un, deux, perso, trois]` ; `deux` is not back.
- **Data** — the fixture, then the template's new files.
- **Limits** — the project still lists `deux` after its folder was deleted, and the test expects it.
</details>

### `a deleted project is not made again when a later version ships one more example ; its session comes without project`

Deleting the « Exemples » project must be final, even when an update brings a new conversation.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the project deleted, a template with session C delivers exactly `sessions/C` ;
  no project folder comes back ; session C's file holds `c\n`.
- **Data** — the fixture after one run.
- **Limits** — where session C then shows in the rail is not checked.
</details>

### `an install older than the list : what is there stays as it is and counts as delivered ; the person's own « exemples » project is merged into`

A studio installed before examples were tracked must not lose what it has, nor have it replaced.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `exemple` edited, your own `un`, your project `À moi` (animations `[x]`) and its
  `CLAUDE.md` `mine`, one run leaves the files as they were ; the project becomes title `À moi`,
  sessions `[A, B]`, animations `[x, un, deux]` ; once `exemple` is deleted, the next run returns
  `[]`.
- **Data** — the existing files written before the first run.
- **Limits** — merged from an empty sessions list and one animation only.
</details>

### `no Claude home : the conversations wait for one, the rest is delivered`

When Claude's home is not there yet, the conversations must wait for it instead of being lost.

<details><summary>Checks, data, limits</summary>

- **Checks** — with no Claude home, the run returns the 3 animations and the project, its sessions
  `[]` ; the next run with a home returns sessions A and B, and the project lists `[A, B]`.
- **Data** — the fixture, run once with `claude: undefined`.
- **Limits** — the session files in the home are not read on the second run.
</details>

## `test/examples/examples-shipped.test.mjs`

Unit, a text scan : every file under the repository's `template/examples/` (animations,
conversations, the « Exemples » project), no module loaded.

### `every shipped example file is free of the maker's token, name, e-mail, hosts and paths`

The examples go to everyone who installs the studio : they must carry no token, name or machine
detail of whoever made them.

<details><summary>Checks, data, limits</summary>

- **Checks** — conversations (`.jsonl`) exist ; no file matches `sk-ant-`, the maker's names, an
  e-mail address, the maker's host names, `host.docker.internal`, or a path under `/workspace`,
  `/Users`, `/root`, `/home/…` (other than `/home/node/.claude`) or a Windows drive ; no memory file
  of the person, except in the two conversations kept on purpose. The list of hits is `[]`.
- **Data** — the real `template/examples/`, every file read as text.
- **Limits** — tokens not starting with `sk-ant-` are not looked for ; the patterns list known names :
  a new machine name needs a new pattern.
</details>

### `no file of the machine that made them : no check leftovers, no .claude folder, no export`

Leftovers of making the examples — check files, Claude's settings, rendered videos — must not ship.

<details><summary>Checks, data, limits</summary>

- **Checks** — no path under `template/examples/` holds `.check-`, a `.claude/` folder, or ends in
  `.webm` or `.mp4`.
- **Data** — the real folder.
- **Limits** — other video formats (`.mov`) are not in the pattern.
</details>

### `the conversations keep only user and assistant records, each one's parent in the file`

A shipped conversation must open in the rail as a clean chat, with no broken record in it.

<details><summary>Checks, data, limits</summary>

- **Checks** — every line of every session is JSON ; its type is `user`, `assistant` or a `system`
  `compact_boundary` ; its `parentUuid` is null or a record of the same file ; its `sessionId` is the
  file's name.
- **Data** — the real `template/examples/sessions/`.
- **Limits** — the order of parents and the messages' text are not checked.
</details>

### `the project lists every shipped conversation and animation`

The « Exemples » project must group every example, or one would float outside it in the rail.

<details><summary>Checks, data, limits</summary>

- **Checks** — the project's `sessions` sorted equal the session file names ; its `animations` equal
  the folders of `template/examples/animations/`.
- **Data** — the real `project.json` and folders.
- **Limits** — the title, pages and plans of the project are not checked.
</details>
