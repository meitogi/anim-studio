> Français : [README.fr.md](README.fr.md)

# Layout — the tests (`test/layout/`)

These tests guard how the studio is laid out and moved through : the side panel's tabs, « En
grand », the URLs and Back / Forward, the keyboard shortcuts, Paramètres and the desktop
notifications. Most load the real `index.html` and the page's own scripts into jsdom ; `tabs` and
part of `shortcuts` test the modules alone, in Node.

Feature page : [layout](../../features/layout/README.md) · The book : [README.md](../README.md)

- [layout-views.md](layout-views.md) — screen in jsdom, the page's scripts and stylesheets : « En
  grand », one tab per page, every tab's ×, the « + » and « ⌄ » menus, the folded rail. 14 tests.
- [notify.md](notify.md) — screen in jsdom, `web/notify.js` with a stand-in `Notification` : the
  switch, the browser's answer, the end-of-turn notification. 7 tests.
- [router.md](router.md) — screen in jsdom, the page's scripts with `web/router.js` : readable
  URLs, history entries, Back / Forward, a reload, the steps. 10 tests.
- [settings.md](settings.md) — screen in jsdom, `web/settings.js` : the token window, Raccourcis,
  Notifications, the header's Aide and Paramètres. 9 tests.
- [shortcuts.md](shortcuts.md) — unit (`web/shortcuts.js` in Node) and screen in jsdom (its
  dispatcher, and Aperçu's keys in `web/preview.js`). 13 tests.
- [tabs.md](tabs.md) — unit, `web/tabs.js` in Node : the tabs as state, the steps, `ago`. 10 tests.
