> Français : [bootstrap.fr.md](bootstrap.fr.md)

# `test/skills/bootstrap.test.mjs`

The versions of a skill at boot. Chapter : [README.md](README.md)

## `test/skills/bootstrap.test.mjs`

Unit : `bootstrapWork` of `server/server.mjs` on a temporary template (`motion-design`,
`planifier-video`, the sample animation) and `work/`, its log lines collected.

### `bootstrap : a changed skill stays and its new version waits in new/ ; an added one stays ; an untouched one is updated`

An update must never erase a skill you changed : the new version waits beside it for you to choose.

<details><summary>Checks, data, limits</summary>

- **Checks** — your `motion v1 + my recipe` stays, `.anim-studio/new/…` holds `motion v2`, your
  `mon-style` stays, the untouched `planifier-video` becomes `plan v2` ; a log says
  `new version of 1 file(s)` with the path ; the stamp keeps the sha256 of `motion v1` ; a second
  boot logs no `new version` line ; `v3` replaces the waiting copy ; a deleted skill is not brought back.
- **Data** — the fixture.
- **Limits** — the log is matched by its words ; one changed skill only.
</details>

### `bootstrap : a version dismissed (stamp « ignored ») is not offered again, the next one is ; a file back to the template drops the waiting one`

« Ignorer » must silence one version, not every later one ; and a waiting copy must go once it is no
longer needed.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `ignored` holding the sha256 of `motion v2`, no copy waits ; `ignored` survives
  another boot ; `motion v3` waits ; the template back to `motion v1` removes it ; `v3` again waits ;
  your file set to `motion v3` removes it.
- **Data** — the stamp written by hand by the test.
- **Limits** — `ignored` is written by the test, not by the Skills API (`api.test.mjs` does that).
</details>

### `bootstrap : a .anim-studio/new linked out of /work is never written through`

A link planted in place of the waiting folder must not let the boot write outside `work/`.

<details><summary>Checks, data, limits</summary>

- **Checks** — with `.anim-studio/new` a link to an outside folder, after a boot that folder is
  still empty and your skill still `mine`.
- **Data** — a link to an empty folder beside the fixture.
- **Limits** — the boot's log in that case is not checked.
</details>
