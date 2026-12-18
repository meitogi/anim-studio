> Français : [api.fr.md](api.fr.md)

# `test/skills/api.test.mjs`

The Skills tab's API. Chapter : [README.md](README.md)

## `test/skills/api.test.mjs`

In-process server : `createSkills` of `server/skills.mjs` behind a real HTTP server, after
`bootstrapWork` (`server/server.mjs`) has copied a temporary template with `motion-design` and
`planifier-video` ; then your edit, a template update to `v2` and a skill of your own, `mon-style`.

### `skills : the list carries each skill, its description and the state of each of its files`

The Skills tab must tell, for each skill, whether it is yours, untouched, or has a new version
waiting.

<details><summary>Checks, data, limits</summary>

- **Checks** — `GET /api/skills` gives exactly `mon-style` (`Mon style.`, `added`, its `SKILL.md`
  added), `motion-design` (`Motion rules.`, `update` : `SKILL.md` edited with an update and an
  origin, `recipes.md` origin) and `planifier-video` (`Plan a video.`, `origin`).
- **Data** — `SKILL.md` `v1` edited to `v1 + mine`, the template moved to `v2`, two boots.
- **Limits** — the order is pinned ; a skill with no description or a deleted file is not in the
  fixture.
</details>

### `skills : compare gives both texts ; take sets the person’s aside in old/ and writes the new one ; the state follows`

« Prendre la nouvelle » must keep a copy of your version, never just erase it.

<details><summary>Checks, data, limits</summary>

- **Checks** — compare with `new` gives `mine` `v1 + mine` and `theirs` `v2` ; take → 200, `old`
  under `.anim-studio/old/<date>/.claude/skills/motion-design/SKILL.md` holding `v1 + mine` ; the
  skill is now `v2`, `new/` is empty, the stamp holds the sha256 of `v2`, the state is `origin` ;
  a later template `v3` then updates it.
- **Data** — the fixture ; `sha256` from `node:crypto`.
- **Limits** — the date in the path is matched by its shape, not compared with a clock.
</details>

### `skills : « Version d’origine » compares with the template and takes it back ; an added file has none`

« Version d’origine » must bring back the shipped text of a file you changed, and not exist for a
skill you wrote.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `recipes.md` changed to `recipes mine`, compare with `origin` gives both texts,
  take keeps `recipes mine` in `old/` and writes `recipes v1` ; `mon-style` with `origin` → 404 ;
  take from `new` with no update waiting → 404.
- **Data** — the fixture.
- **Limits** — the 404s are checked by status only.
</details>

### `skills : ignore keeps the person’s version, empties new/, and the next boot does not offer that version again`

« Ignorer » must silence that version for good, without touching your file.

<details><summary>Checks, data, limits</summary>

- **Checks** — ignore → 200 ; the file stays `v1 + mine` ; `new/` is empty ; the stamp's `ignored`
  holds the sha256 of `v2` ; after a boot `new/` is still empty ; the state is `edited`.
- **Data** — the fixture.
- **Limits** — the state is read by position (`skills[1]`), not by name.
</details>

### `skills : a new skill starts from the model ; a taken name is a 409, a bad one a 400`

« Nouveau skill » must start from a valid skill file, and refuse a name that is taken or unsafe.

<details><summary>Checks, data, limits</summary>

- **Checks** — POST `{ name: 'mon-montage' }` → 201, exactly `{ name, path:
  '.claude/skills/mon-montage/SKILL.md' }`, the file is `skillModel('mon-montage')` with its front
  matter, its description starting `Quand Claude doit suivre ce skill` ; the same name → 409 ;
  `../x`, `Mon`, `''`, `a/b`, `.cache`, 65 `x` → 400.
- **Data** — the fixture.
- **Limits** — the reason of each 400 is not checked.
</details>

### `skills : paths stay in /work/.claude/skills/ — no dot segment, no link followed out`

The Skills tab must not become a way to read or write outside the skills folder.

<details><summary>Checks, data, limits</summary>

- **Checks** — compare on `../stamp.json`, `motion-design/../../CLAUDE.md`, `.hidden/SKILL.md`,
  `SKILL.md`, `a\b/c` → 400 ; a skill folder that is a link out is not listed, take on it → 403, the
  outside `SKILL.md` still `outside`.
- **Data** — `planifier-video-link`, a link to an outside folder, also present in the template.
- **Limits** — compare through the link is not tried.
</details>

### `skills : a page (X-Anim-Page) reads the list but is refused every write`

A page Claude made may show your skills, but must never change them.

<details><summary>Checks, data, limits</summary>

- **Checks** — `pageRefusal` is `''` for GET `/api/skills`, and a refusal for POST on `/api/skills`,
  `take` and `ignore`.
- **Data** — request-like objects with `x-anim-page: p`.
- **Limits** — the function alone : no request reaches the skills server with the page header.
</details>
