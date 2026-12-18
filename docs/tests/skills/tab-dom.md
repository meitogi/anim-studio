> Français : [tab-dom.fr.md](tab-dom.fr.md)

# `test/skills/tab-dom.test.mjs`

The Skills tab on screen. Chapter : [README.md](README.md)

## `test/skills/tab-dom.test.mjs`

Screen in jsdom : the real `index.html` with `web/diff.js` and `web/skills.js` ; `fetch` answers the
skills API from a fixed list, the editor of `files.js` and the confirmation box are stubs.

### `skills tab : the list with its chips, the first skill in the editor, its update notice`

Opening Skills must show each skill's state, open the first one, and say when a new version waits.

<details><summary>Checks, data, limits</summary>

- **Checks** — the items are exactly `motion-design` « nouvelle version disponible » and
  `planifier-video` « d’origine », the first current ; the editor is on
  `.claude/skills/motion-design/SKILL.md`, the tooltip of its hint says `environ 4 s après un enregistrement` ; file
  buttons `SKILL.md`, `recipes.md` ; « Version d’origine » shown ; the notice reads `Nouvelle version de motion-design … elle est
  gardée` with buttons `Comparer`, `Prendre la nouvelle`, `Ignorer`.
- **Data** — the `SKILLS` list in the test.
- **Limits** — the editor is a stub : the real editor and its saving are not run here.
</details>

### `skills tab : Comparer shows the lines that change ; Prendre la nouvelle calls take and says where theirs went`

« Comparer » must show the real differences, and « Prendre la nouvelle » must tell you where your
version was kept.

<details><summary>Checks, data, limits</summary>

- **Checks** — Comparer calls `GET /api/skills/compare?path=motion-design%2FSKILL.md&with=new` ;
  the lines are exactly `same| a`, `del|- v1 + mine`, `add|+ v2`, `same| b`, `add|+ c` ; Prendre la
  nouvelle calls `POST …/take?…&from=new` ; the page says `mise de côté : .anim-studio/old/`, hides
  the notice, the chip reads « d’origine ».
- **Data** — compare texts `a\nv1 + mine\nb` and `a\nv2\nb\nc` ; the fake take switches the list.
- **Limits** — the new state comes from the fake : the page's reaction is tested, not the server.
</details>

### `skills tab : Ignorer calls ignore ; picking a skill opens its file and the tab remembers it`

« Ignorer » must reach the server, and the tab must remember the skill you picked.

<details><summary>Checks, data, limits</summary>

- **Checks** — Ignorer calls `POST /api/skills/ignore?path=motion-design%2FSKILL.md` ; a click on
  `planifier-video` opens its `SKILL.md`, the tab state is exactly
  `{ skill: 'planifier-video', file: 'SKILL.md' }` ; an untouched skill with one file shows no
  « Version d’origine » button and no file switch.
- **Data** — the same fake.
- **Limits** — Ignorer is picked by position, not by its label ; the notice after Ignorer is not
  checked.
</details>

### `skills tab : an action the server refuses says so above the file`

When an action fails, the tab must say so instead of looking as if it worked.

<details><summary>Checks, data, limits</summary>

- **Checks** — with ignore answering 404 `{ error: 'no-version', message: '' }`, the page shows
  exactly `Pas fait : no-version.`
- **Data** — the fake, wrapped for the ignore route.
- **Limits** — the message is empty : how a real message is shown is not tried, nor that it sits above the file.
</details>
