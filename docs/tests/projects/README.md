> Français : [README.fr.md](README.fr.md)

# Projects — the tests (`test/projects/`)

These tests protect the sessions rail and the projects : sessions grouped and ordered, a project's
own `CLAUDE.md` given to Claude, the deletes that ask first and never lose another file. The
server runs in the test's process over HTTP on a temporary `work/`, the page in jsdom with an
in-memory `fetch`.

Feature page : [projects](../../features/projects/README.md) · The book : [README.md](../README.md)

- [chat-projects.md](chat-projects.md) — `chat-projects.test.mjs`, in-process chat : a session run inside its project — 3 tests.
- [projects-dom.md](projects-dom.md) — `projects-dom.test.mjs`, screen in jsdom : rail, move, band, editor, filters, deletes — 17 tests.
- [projects.md](projects.md) — `projects.test.mjs`, in-process server : the files on disk, moves, tags, delete refusal — 8 tests.
- [rail-order.md](rail-order.md) — `rail-order.test.mjs`, unit on files : the rail's order — 2 tests.
- [rail.md](rail.md) — `rail.test.mjs`, screen in jsdom : letters, live marks, motion — 5 tests.
- [sessions.md](sessions.md) — `sessions.test.mjs`, in-process server : deleting sessions safely — 11 tests.
