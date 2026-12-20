> Français : [README.fr.md](README.fr.md)

# The browser suites (`test/browser/`)

A real Chromium, the agent browser, drives the running studio : what jsdom cannot see — layout,
colours, the preview's frame, real encoding. `npm run test:browser`, never in `npm test` ; the
suites change `work/` (a throwaway stack). The studio's address is `STUDIO_URL` ; on the agent
browser's pool, `STUDIO_URL=http://localhost:25003`.

The book : [README.md](../README.md) · How to run them : [TESTING.md](../../TESTING.md#the-browser-suites)

## The pages

- [The screens](screens.md) — `header`, `layout`, `views`, `tabs`, `urls`, `contrast`,
  `polish2`, `walk-fixes` : the header, the panels, the tabs, the addresses, the contrast and the
  alignment.
- [Chat and sessions](chat-and-sessions.md) — `activity-page`, `background`, `delete-sessions`,
  `mentions`, `projects`, `folders`, `page-jsdom`, `core-page` : the chat, the rail, the projects,
  the files of Claude, the token badge.
- [Gallery and preview](gallery-and-preview.md) — `gallery`, `gallery-scale`, `fix-gsap`,
  `hover-flash`, `goto`, `params`, `showcase`, `fresh-examples` : the cards, Aperçu, the
  Réglages, the shipped animations.
- [Export, pages and walks](export-pages-walks.md) — `export-look`, `queue`, `toast`,
  `showcase-export`, `pages-page`, `page-launch`, `release-walk`, `walk` : the videos made in the
  browser, the plan pages, the release walks.

The runner, the paths and the generator (`test/browser/run.mjs`, `env.mjs`, `gen-animations.mjs`)
are described with the test data, in [the book's index](../README.md#the-test-data).
