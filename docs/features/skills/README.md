> Français : [README.fr.md](README.fr.md)

# Skills (`skills`)

![From the template to the Skills tab](schema.png)

A skill is a recipe Claude follows (`/planifier-video`, `motion-design`). The skills are plain
files in `work/.claude/skills/`, on your PC. The **Skills** tab lists them, opens them in the
editor, and tells you when a studio update brings a newer version of a skill you changed :
yours is kept, you compare, then take the new one or ignore it.

## How it fits

- **Where they live.** One folder per skill under `work/.claude/skills/<name>/`, its
  `SKILL.md` first. The tab reads and writes those same files : an edit made in the tab, in
  Fichiers, by Claude or on your PC is the same edit. Nothing is copied, nothing is stored
  elsewhere.
- **The list.** Each skill shows its name, its description on hover, and one state :
  « d'origine » (as the studio wrote it), « modifié par toi » (changed since), « ajouté » (the
  studio never had it), « nouvelle version disponible » (an update brought a newer one).
- **Saving.** The editor is the one of Fichiers, with its conflict check : a file changed
  elsewhere since you opened it asks before overwriting. Claude Code sees the saved skill at the
  next message of every session, a few seconds after the save (measured : about 4 s). A skill
  already followed earlier in a conversation keeps its old text there too : ask for it again.
- **A studio update.** At each start the studio copies its template into `work/` file by file.
  A file nobody changed is replaced by the new version. A file you changed stays as it is ; the
  new version is put beside it in `work/.anim-studio/new/`, and the tab shows the notice :
  **Comparer** (the lines that change), **Prendre la nouvelle** (yours goes to
  `work/.anim-studio/old/<time>/`, nothing is lost), **Ignorer** (yours stays ; that version is
  not offered again, the next one will be).
- **Version d'origine.** For a changed file the studio shipped : compare with the studio's
  version and go back to it, yours set aside the same way.
- **+ Nouveau skill.** A name (lower case, digits, dashes) gives a folder and a `SKILL.md`
  from a small model : its description line, when to use it, steps, rules.
- **Pages.** A page Claude made may read the list but never write : every write route of the
  tab is refused to it.

## Technical

<details>
<summary>Files, functions, formats, tests</summary>

| File | Role |
|---|---|
| [server/skills.mjs](../../../server/skills.mjs) | `/api/skills` : list, new skill, compare, take, ignore ; paths kept in `work/.claude/skills/`, links never followed out |
| [server/server.mjs](../../../server/server.mjs) | `bootstrapWork()`, `copyTracked()` : the template copy, the newer version kept in `new/` |
| [web/skills.js](../../../web/skills.js), [web/skills.css](../../../web/skills.css) | the tab |
| [web/diff.js](../../../web/diff.js) | the line diff of « Comparer » |
| [web/files.js](../../../web/files.js) | `textEditor()` (save, conflict check), `hintFor()` (the reload hint) |
| [DATA.md](DATA.md) | `stamp.json`, `new/`, `old/` |

Routes (JSON) :

| Route | Answer |
|---|---|
| `GET /api/skills` | `{ skills: [{ name, description, state, files: [{ path, state, update, origin }] }] }` |
| `POST /api/skills` `{ name }` | 201 `{ name, path }` ; 409 taken, 400 bad name |
| `GET /api/skills/compare?path=<skill>/<file>&with=new\|origin` | `{ mine, theirs }` ; 404 no such version |
| `POST /api/skills/take?path=…&from=new\|origin` | `{ old }` : where your version went (null when it was the same) |
| `POST /api/skills/ignore?path=…` | the waiting version dismissed |

The text itself goes through `GET` / `PUT /api/files/text`.

Tests : `node --test test/skills/*.test.mjs` — the boot contract (`bootstrap`), the API
(`api`), the tab in jsdom (`tab-dom`), the diff (`diff`). The reload delay is measured, not
tested : `node test/skills/measure-reload.mjs` runs the Claude Code binary against the mock API
(`test/mock-api/`, no token) ; re-run it when the Claude Code version changes.

The test book, each test explained (why, what it checks, its limits) : [tests/skills/](../../tests/skills/README.md)

</details>
