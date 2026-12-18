> Français : [README.fr.md](README.fr.md)

# Skills — the tests (`test/skills/`)

These tests keep your skills yours : the files in `work/.claude/skills/` are never overwritten by an
update, the newer version waits beside them, and the Skills tab compares, takes or ignores it. Unit
tests run the boot copy on temporary folders ; one file starts the skills API on a port ; the tab
runs in jsdom.

Feature page : [skills](../../features/skills/README.md) · The book : [README.md](../README.md)

- [api.md](api.md) — `test/skills/api.test.mjs` : the Skills tab's API on a real `work/` and
  template, in-process server (7 tests).
- [bootstrap-work.md](bootstrap-work.md) — `test/skills/bootstrap-work.test.mjs` : the boot copy of
  `template/` into `work/`, and Claude's home and config, unit (8 tests).
- [bootstrap.md](bootstrap.md) — `test/skills/bootstrap.test.mjs` : the versions of a skill at
  boot, unit (3 tests).
- [diff.md](diff.md) — `test/skills/diff.test.mjs` : the line diff of « Comparer », unit (3 tests).
- [tab-dom.md](tab-dom.md) — `test/skills/tab-dom.test.mjs` : the Skills tab, screen in jsdom
  (4 tests).

`test/skills/measure-reload.mjs` is a measure, not a test : run by hand, it tells after how long
Claude Code sees an edited skill (see [the test data](../README.md#the-test-data)).
