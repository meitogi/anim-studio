> Français : [bootstrap-work.fr.md](bootstrap-work.fr.md)

# `test/skills/bootstrap-work.test.mjs`

The boot copy of `template/` into `work/`, and Claude's home and config. Chapter : [README.md](README.md)

## `test/skills/bootstrap-work.test.mjs`

Unit : `bootstrapWork`, `prepareClaudeHome` and `prepareClaudeConfig` of `server/server.mjs` on
temporary folders — a template (guide, `motion-design`, `package.json`, the sample), the two
runtimes, a toolkit standing in for `node_modules` ; the last test copies the real `template/`.

### `fresh /work : the guide in .claude/, the skills, the sample ; no plumbing at the top ; the second boot writes nothing`

A new `work/` must hold your files and Claude's guide, not the studio's plumbing, and a restart must
not rewrite anything.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first boot writes exactly `.claude/CLAUDE.md`, the skill and `package.json`,
  moves nothing ; the guide is `guide v1`, the sample `<canvas>` ; the top of `work/` is exactly
  `.anim-studio`, `.claude`, `animations`, `package.json` ; the second boot returns
  `{ files: [], moved: [] }`.
- **Data** — the fixture.
- **Limits** — the runtimes and toolkit are fixtures, not the real ones.
</details>

### `an update replaces what anim-studio wrote, never what the person changed or deleted`

An update of the studio must bring new skills and fix untouched ones, never undo your changes or
your deletions.

<details><summary>Checks, data, limits</summary>

- **Checks** — with your skill `my own skill` and the guide deleted, a template at `v2` with a new
  `planifier-video` writes exactly that new skill ; the guide stays deleted, your skill stays ; the
  untouched new skill then follows its template to `new skill v2`.
- **Data** — the fixture after one boot.
- **Limits** — the waiting copy in `new/` is checked in `bootstrap.test.mjs`, not here.
</details>

### `Claude Code's 0-byte stubs count as absent ; a guide there before anim-studio is the person's`

The empty files Claude Code's sandbox leaves must not block the studio's own, and a guide you wrote
must be kept.

<details><summary>Checks, data, limits</summary>

- **Checks** — with an empty `.claude/CLAUDE.md`, `package.json` and `yarn.lock`, the boot writes
  the guide, the skill and `package.json` (`{"private":true}`), leaves `yarn.lock` empty ; a guide
  then written by hand survives the next boot.
- **Data** — 0-byte files written by the test.
- **Limits** — the hand-written guide comes after the first boot : a non-empty guide there before
  the very first one, as the name says, is not tried.
</details>

### `an existing /work : what earlier images put at its top goes when it is exactly theirs ; the rest stays`

Updating from an older studio must clear the files it left at the top of `work/`, without touching
your animations.

<details><summary>Checks, data, limits</summary>

- **Checks** — the boot moves exactly `CLAUDE.md`, `anim-runtime.js`, `node_modules`,
  `package-lock.json`, `pages-runtime.js`, rewrites `package.json` to `{"private":true}` ; after
  100 ms the top is exactly `.anim-studio`, `.claude`, `animations`, `package.json` ; the guide is in
  `.claude/` ; your animation unchanged ; the stamp forgets `CLAUDE.md` ; the log lists the five ; a
  second boot moves nothing.
- **Data** — an old `work/` with those files, their hashes in the stamp, a toolkit copy in
  `node_modules`.
- **Limits** — `node_modules` goes in the background and the test waits a fixed 100 ms : a slow
  machine can fail it.
</details>

### `an existing /work : a changed guide, a changed runtime, a package the person added — all stay, logged`

What you changed or installed yourself in an old `work/` must stay, and the log must say why.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the guide changed, a runtime changed and `node_modules/their-lib` added, the
  boot moves only `package-lock.json` and `pages-runtime.js` ; the guide, the runtime, `their-lib`
  and `gsap` stay ; the log says `left in … CLAUDE.md, anim-runtime.js, node_modules (their-lib not
  from the toolkit)`.
- **Data** — the old `work/` above, with the three changes.
- **Limits** — `gsap` stays because the whole folder is kept, not on its own.
</details>

### `Claude's home : the old volume copied once when projects/ is absent ; memory/ and the person's CLAUDE.md created, never overwritten`

Your past conversations must follow you from the old volume once, and your personal `CLAUDE.md` must
never be replaced.

<details><summary>Checks, data, limits</summary>

- **Checks** — on an empty home with a legacy folder, `projects/-work/s1.jsonl` and `.claude.json`
  are copied, `CLAUDE.md` is `PERSONAL_CLAUDE_MD`, `memory/` exists, the log says
  `copied from the old volume` ; after you write `mes consignes`, a second call keeps it and does
  not copy a new `s2.jsonl` ; a fresh home holds exactly `CLAUDE.md`, `memory`.
- **Data** — temporary `claude`, `legacy` and `fresh` folders.
- **Limits** — « once » is shown by `s2` not coming ; an empty `projects/` is not tried.
</details>

### `claude config : first-run screens answered, existing settings kept, broken file left alone`

Claude Code must start without its first-run questions, keeping your own settings, and a damaged
file must not be erased.

<details><summary>Checks, data, limits</summary>

- **Checks** — a fresh `.claude.json` has `hasCompletedOnboarding` true, `theme` `dark`, the trust
  of `/work` accepted ; an existing one keeps `userID` `u1`, `theme` `light`, gets exactly
  `{ allowedTools: ['x'], hasTrustDialogAccepted: true }` for `/work` ; `{broken` is left byte for
  byte.
- **Data** — a temporary folder.
- **Limits** — the broken case only checks the file is left ; its log is not read.
</details>

### `the real template : the guide lands in /work/.claude/CLAUDE.md and names where the runtimes are`

The guide Claude reads must land where Claude Code finds it, and point Claude at the real runtime.

<details><summary>Checks, data, limits</summary>

- **Checks** — with the repository's `template/`, the boot writes `.claude/CLAUDE.md`, no
  `CLAUDE.md` at the top ; the guide names `/opt/anim-studio/runtime/anim-runtime.js` and holds
  `register({ params, build`.
- **Data** — the real `template/` ; fixture runtimes and toolkit.
- **Limits** — two strings of the real guide are checked, nothing more of its text.
</details>
