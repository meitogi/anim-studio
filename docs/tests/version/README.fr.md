> English : [README.md](README.md)

# Version — les tests (`test/version/`)

Ces tests protègent la façon dont le studio s'installe, se met à jour et se nomme : les scripts
d'installation, le fichier compose de release, les commandes que montrent l'Aide et les README,
la ligne de version et la version de la passerelle. La plupart lisent des fichiers comme du texte
et les comparent à `web/version.js` ; quelques-uns lancent le vrai serveur ou chargent l'Aide dans
jsdom.

Le cahier : [README.fr.md](../README.fr.md) (cette fonctionnalité n'a pas encore de page à elle)

- [compose-release.fr.md](compose-release.fr.md) — `compose.release.yaml` face à `compose.yaml`, contrôle de texte — 3 tests
- [help.fr.md](help.fr.md) — l'Aide dans jsdom, `listLibraries` et `/api/libraries` sur le vrai serveur — 9 tests
- [install.fr.md](install.fr.md) — `install.ps1` et `install.sh` lus comme du texte — 12 tests
- [readmes.fr.md](readmes.fr.md) — `readme.test.mjs` : les commandes et les liens des README, les prompts des exemples, contrôle de texte — 5 tests
- [version.fr.md](version.fr.md) — semver, les commandes, les réponses de version de la passerelle et du serveur — 5 tests
