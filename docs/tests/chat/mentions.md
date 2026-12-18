> Français : [mentions.fr.md](mentions.fr.md)

# `test/chat/mentions.test.mjs`

The « @ » list of the prompt box, the @path chips in the chat, and Fichiers' two roots.

Chapter : [README.md](README.md)

## `test/chat/mentions.test.mjs`

Screen in jsdom, plus the pure functions of `messages.js` : the real `index.html` with `copy.js`, `app.js`, `tabs.js` (through `test/tabs-dom.mjs`), `files.js`, `mentions.js` and `messages.js` ; fetch answers from a fixed listing of `/work` folders, a search table keyed by query, and Claude's home (`root=claude`).

### `mentions : mentionText quotes a path with a space — the one form Claude Code attaches`

Claude Code attaches a file only from `@path` or `@"path with space"` ; any other spelling and Claude never sees the file.

<details><summary>Checks, data, limits</summary>

- **Checks** — `mentionText('animations/nitrites-s01-titre/')` is `@animations/nitrites-s01-titre/` ; `mentionText('uploads/a b.png')` is `@"uploads/a b.png"`.
- **Data** — two inline paths.
- **Limits** — no path holding a quote or an `@`.
</details>

### `mentions : splitMentions — start or after whitespace, @"…" for spaces, a trailing period is text`

Decides which part of a message is a cited file ; an e-mail address or a sentence's final dot must not become one.

<details><summary>Checks, data, limits</summary>

- **Checks** — `vois @a/b.png, et @"c d/e.txt".` splits into text, mention `a/b.png`, text, mention `c d/e.txt`, text `.` ; `mail@example.com`, `(@a.png)`, `@`, `@.`, `rien` stay one text each ; `a\n@b c` gives a mention `b` after a line break.
- **Data** — inline strings.
- **Limits** — a period is the only punctuation tried after a mention.
</details>

### `mentions : « @ » at the start or after a space opens the list ; in a word, after « ( » or a closed quote it does not`

The list must open when the person cites a file, and stay out of the way when they type an address or a parenthesis.

<details><summary>Checks, data, limits</summary>

- **Checks** — `@nitr` opens the list (`aria-expanded` true), asks `/api/files/search?q=nitr&limit=12` and shows its four paths ; `mail@nitr`, `(@nitr`, `@"a b" `, `plain text` keep it closed ; `regarde @` asks `q=` ; `@"a b` shows `uploads/a b.png` ; `@zzz` shows `Rien dans /work ne correspond à « zzz ».`
- **Data** — the search table, keyed by exact query ; an unknown query gets an empty list.
- **Limits** — the ranking is the fixture's, not the server's.
</details>

### `mentions : each row has its icon by kind, its path and a muted hint`

The icon and the hint let the person tell an animation from a page or an image before choosing.

<details><summary>Checks, data, limits</summary>

- **Checks** — the rows' types are `['animation','page','image','text']`, their hints `animation`, `page` and two sizes ; each row has `role="option"` and a hidden icon ; `pathType()` gives `animation`, `folder`, `page`, `video` (for `.MP4`), `file`.
- **Data** — the `nitr` search result.
- **Limits** — the expected sizes come from the page's own `humanSize()`, so a wrong size formula passes.
</details>

### `mentions : ↑ ↓ move (and wrap), Enter inserts a file with a space after it and does not send, the list closes`

With the list open, Enter must pick a file, not send a half-written message.

<details><summary>Checks, data, limits</summary>

- **Checks** — the first row is selected ; two ↓ select `img/nitrate.png` and `aria-activedescendant` follows ; three ↑ wrap to the last row ; Enter makes the prompt `vois @animations/nitrites-s01-titre/index.html `, closes the list, sends nothing ; a second Enter sends that text.
- **Data** — the `nitr` search result.
- **Limits** — the wrap is tried from the first row only.
</details>

### `mentions : Tab inserts too ; the rest of the word under the caret is replaced ; a path with a space is quoted`

Picking a file in the middle of a sentence must replace only the word being typed.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `@nitr suite`, caret after `@nitr`, Tab on the third row gives `@img/nitrate.png suite`, caret after the inserted space ; `@"a bxyz` with the caret at 5 gives `@"uploads/a b.png" `.
- **Data** — the `nitr` and `a b` search results.
- **Limits** — Tab is tried once.
</details>

### `mentions : Escape closes and the same @ stays closed while typing ; a new @ opens again`

Escape must really dismiss the list, so the person can keep typing and send.

<details><summary>Checks, data, limits</summary>

- **Checks** — Escape closes the list ; typing on to `@nitr` keeps it closed and Enter sends `@nitr` ; `x @nitr` opens it again.
- **Data** — the search table.
- **Limits** — only the open or closed state, not the requests made meanwhile.
</details>

### `mentions : a click inserts ; a folder inserts « folder/ » and keeps the list open on its content`

Choosing a folder lets the person walk down into it instead of citing the whole folder by mistake.

<details><summary>Checks, data, limits</summary>

- **Checks** — clicking the folder row gives `@animations/nitrites-s01-titre/`, keeps the list open and asks for that folder (`q=animations%2Fnitrites-s01-titre%2F`) ; ↓ and Enter give `…/meta.json ` ; `@upl` then a folder with a space gives `@"up loads/`, then `@"up loads/x.txt" `.
- **Data** — the search results for `nitr`, the folder, `upl`, `up loads/`.
- **Limits** — only the first row is clicked.
</details>

### `mentions : « @ » on a Fichiers row and a drop quote a name with a space`

A file named with a space, cited from Fichiers, must still reach Claude.

<details><summary>Checks, data, limits</summary>

- **Checks** — an `anim:mention` event for `uploads/a b.png` makes the prompt `@"uploads/a b.png" `.
- **Data** — one event dispatched by hand.
- **Limits** — despite its name, no drop runs here : only the event a row's « @ » and a drop both send (drops are in `test/chat/mention.test.mjs`).
</details>

### `mentions : the @paths of a sent message that exist become chips ; an unknown one stays text`

A chip promises the file exists ; a typo must stay plain text.

<details><summary>Checks, data, limits</summary>

- **Checks** — a message citing seven paths gives seven chips, typed `animation`, `page`, `text`, `image`, `video`, `file`, `folder` ; `@inconnu.txt.` stays text ; each chip is a button with its icon, the first titled `Ouvrir dans Aperçu : animations/nitrites-s01-titre` ; the folder `img` is listed once.
- **Data** — the fixed listings of `/work`.
- **Limits** — one unknown path only.
</details>

### `mentions : a chip opens what it names — Aperçu, the page tab, the editor, Fichiers at that place`

A chip is a shortcut : each kind of file must open where it can be seen.

<details><summary>Checks, data, limits</summary>

- **Checks** — the animation chip opens `nitrites-s01-titre`, the page chip `outil` ; `notes.md` sends `anim:edit` then opens the editor ; the image opens Fichiers at `work/img` with its preview `/api/files/raw?path=img%2Fphoto.png` ; the folder opens Fichiers at `work/uploads`.
- **Data** — the listings ; stubs that record which panel, animation or page was asked for.
- **Limits** — Aperçu and the editor are stubs : only the request is checked.
</details>

### `mentions : in Claude's replies too, but not inside code ; a streamed reply keeps its chips`

Claude cites files too ; code must stay code, or a command would turn into buttons.

<details><summary>Checks, data, limits</summary>

- **Checks** — a streamed `J'ai lu @notes.md` shows one chip ; after more deltas the chips are `['notes.md','img/photo.png']`, while `@img/photo.png` in inline code and `@notes.md` in a fence stay code.
- **Data** — two inline deltas.
- **Limits** — the chips' paths are checked, not that the first chip survived the redraw.
</details>

### `mentions : a path out of /work or with « .. » never becomes a chip`

A chip must never point outside the workspace.

<details><summary>Checks, data, limits</summary>

- **Checks** — `resolveMention()` is null for `/etc/hostname`, `../x`, `img/../notes.md`, `a\b` and `notes.md/` ; `notes.md` gives `{path:'notes.md', kind:'file', size:10, type:'text'}`.
- **Data** — direct calls.
- **Limits** — encoded traversal (`%2e%2e`) is not tried.
</details>

### `mentions : « Tes consignes » and « Mémoire de Claude » are offered by name and insert their absolute path`

Lets the person point Claude at its own instructions and memory, which live outside `/work`.

<details><summary>Checks, data, limits</summary>

- **Checks** — `@consig` offers `Tes consignes` (hint `claude/CLAUDE.md`) and inserts `@/home/node/.claude/CLAUDE.md ` ; `@memoire` finds `Mémoire de Claude` despite the accent ; a bare `@` ends with both ; `@animations/` offers neither ; `claudeEntries('claude/memory')` gives `memory/MEMORY.md`.
- **Data** — the `root=claude` listing : `memory/`, `projects/`, `.claude.json`, `CLAUDE.md`.
- **Limits** — the home folder is written as a literal on both sides.
</details>

### `mentions : their chips carry the name and open the editor on Claude's home ; any other path there stays text`

Only the two files meant for the person become chips in Claude's home ; its settings stay plain text.

<details><summary>Checks, data, limits</summary>

- **Checks** — of two cited paths only `Mémoire de Claude` is a chip, titled `Ouvrir dans l'éditeur : claude/memory/MEMORY.md` ; a click sends `{path:'memory/MEMORY.md', root:'claude'}`, the editor shows `claude/memory/MEMORY.md` and asks `/api/files/text?path=memory%2FMEMORY.md&root=claude` ; `settings.json` resolves to null.
- **Data** — the `root=claude` listing.
- **Limits** — the file's content in the editor is not checked.
</details>

### `Fichiers : « Mes fichiers » open, « Claude » folded ; dot entries and the sandbox stubs hidden until the toggle`

Fichiers shows the person's files first and hides the clutter, while keeping it one click away.

<details><summary>Checks, data, limits</summary>

- **Checks** — « Mes fichiers » is open, « Claude » folded and not fetched ; the list shows 6 names, hiding `.claude`, `node_modules`, `.env`, `package.json`, `yarn.lock` ; the toggle shows all 11 ; opening « Claude » shows `CLAUDE.md`, `memory` pinned as `tes consignes`, `sa mémoire`, and folds `projects`, `.claude.json` under `Fichiers techniques de Claude (2)`.
- **Data** — the listings with their hidden names ; the `root=claude` listing.
- **Limits** — which names are « technical » is fixed by the fixture.
</details>

### `Fichiers : « Joindre », « + Ajouter des fichiers », « Envoyer des fichiers » are reached with Tab and open with Enter or Space`

The three upload buttons must work from the keyboard, not only with a mouse.

<details><summary>Checks, data, limits</summary>

- **Checks** — for `chat-pick`, `gallery-pick`, `files-pick`, the label has `tabIndex` 0 and `role="button"`, and Enter and Space each open the file picker once.
- **Data** — the real `index.html` ; the inputs' `click()` counted.
- **Limits** — the labels' words are not checked, and Tab is not pressed : only `tabIndex` is read.
</details>
