> Français : [README.fr.md](README.fr.md)

# Session gate — the tests (`test/session-gate/`)

These tests protect what tells the person how full a session is — the chips, the red warning,
the gate that replaces the prompt box — and the drafts every session keeps. The rule is tested
in Node, the chat's reading of the limits with a stand-in for the SDK, the page in jsdom through
`test/session-gate/page.mjs`.

Feature page : [session-gate](../../features/session-gate/README.md) · The book : [README.md](../README.md)

- [rule.md](rule.md) — `rule.test.mjs`, unit : when the gate closes (cold, long, example) and the words of the time slept — 6 tests.
- [aide.md](aide.md) — `aide.test.mjs`, screen in jsdom : the Aide's sections the chips open — 2 tests.
- [drafts.md](drafts.md) — `drafts.test.mjs`, screen in jsdom : a draft per session, kept across a reload — 7 tests.
- [gate-page.md](gate-page.md) — `gate-page.test.mjs`, screen in jsdom : the gate, its ways out and their cost, the draft carried — 9 tests.
- [recap.md](recap.md) — `recap.test.mjs`, unit and chat : the studio's recap from a fixture transcript, the new session it opens, no Claude call — 4 tests.
- [limits.md](limits.md) — `limits.test.mjs`, unit and chat : the 5 h and weekly windows, the cache lifetime — 6 tests.
- [activity-page.md](activity-page.md) — `activity-page.test.mjs`, screen in jsdom : the chips, the warning, Activité, « Reprendre » — 11 tests.
