> English : [README.md](README.md)

# Disposition — les tests (`test/layout/`)

Ces tests protègent la façon dont le studio est disposé et parcouru : les onglets du panneau, « En
grand », les adresses et Précédent / Suivant, les raccourcis clavier, Paramètres et les
notifications du bureau. La plupart chargent le vrai `index.html` et les scripts de la page dans
jsdom ; `tabs` et une partie de `shortcuts` testent les modules seuls, dans Node.

Page de la fonctionnalité : [layout](../../features/layout/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [layout-views.fr.md](layout-views.fr.md) — écran dans jsdom, les scripts et feuilles de style de
  la page : « En grand », un onglet par page, la × de chaque onglet, les menus « + » et « ⌄ », le
  rail replié. 14 tests.
- [notify.fr.md](notify.fr.md) — écran dans jsdom, `web/notify.js` avec une doublure de
  `Notification` : l'interrupteur, la réponse du navigateur, la notification de fin de tour. 7 tests.
- [router.fr.md](router.fr.md) — écran dans jsdom, les scripts de la page avec `web/router.js` :
  les adresses lisibles, les entrées d'historique, Précédent / Suivant, un rechargement, les
  étapes. 10 tests.
- [settings.fr.md](settings.fr.md) — écran dans jsdom, `web/settings.js` : la fenêtre du token,
  Raccourcis, Notifications, l'Aide et les Paramètres de l'en-tête. 9 tests.
- [shortcuts.fr.md](shortcuts.fr.md) — unitaire (`web/shortcuts.js` dans Node) et écran dans jsdom
  (son répartiteur, et les touches d'Aperçu dans `web/preview.js`). 13 tests.
- [tabs.fr.md](tabs.fr.md) — unitaire, `web/tabs.js` dans Node : les onglets comme état, les
  étapes, `ago`. 10 tests.
