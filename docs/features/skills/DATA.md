# Skills — data

> Français : same files, same names — the explanation in French is in [README.fr.md](README.fr.md).

Everything lives in the user's `work/` folder (`/work` in the container). Paths below are
relative to it.

## `.claude/skills/<name>/…`

The skills themselves : plain files, `SKILL.md` first (YAML front-matter `name`,
`description`). Written by the person (Skills tab, Fichiers, their PC), by Claude (its Write /
Edit tools), and by the studio's boot copy for the files nobody changed.

## `.anim-studio/stamp.json`

```json
{
  "files": { ".claude/skills/motion-design/SKILL.md": "<sha256 of what anim-studio wrote>" },
  "ignored": { ".claude/skills/motion-design/SKILL.md": "<sha256 of a version dismissed>" }
}
```

- `files[rel]` : the hash of the template version the studio last wrote at `rel`. A file whose
  hash differs is the person's : the boot never overwrites it. « Prendre la nouvelle » and
  « Version d'origine » set it to the version they write.
- `ignored[rel]` : the hash of a version « Ignorer » dismissed. The boot does not offer that
  exact version again ; a different one is offered. Taking a version clears it.

The boot copy covers every template file (the guide `.claude/CLAUDE.md` too), the tab shows the
skills only.

## `.anim-studio/new/<rel>`

The template's version of a file the person changed, when it differs from what the studio last
wrote (and is not ignored). Written by the boot, replaced by a newer one, removed when taken,
ignored, or when the person's file becomes equal to the template's. Its presence is the
« nouvelle version disponible » state.

## `.anim-studio/old/<time>/<rel>`

The person's version, set aside when « Prendre la nouvelle » or « Version d'origine » replaced
it ; `<time>` is the ISO moment with `:` and `.` as `-` (`2026-12-18T14-25-00-000Z`). Never
removed by the studio.

## Safety

Every path is resolved through its links before a read or a write : a skill folder, `new/` or
`old/` that is a link out of `work/` is never read or written through.
