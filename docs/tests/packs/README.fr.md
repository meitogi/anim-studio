> English : [README.md](README.md)

# Packs — les tests (`test/packs/`)

Ces tests protègent les packs que Claude ajoute à une animation : le catalogue, la commande
`anim-pack`, la façon dont un import trouve un pack, Paramètres › Stockage, et surtout que la
réserve où Claude peut écrire n'atteint jamais le serveur qui tient le token. Des fichiers
unitaires, le vrai serveur et l'aperçu sur des ports locaux, un fichier d'écran dans jsdom. Données
partagées : `test/packs/store.mjs`.

Page de la fonctionnalité : [packs](../../features/packs/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [api.fr.md](api.fr.md) — `test/packs/api.test.mjs` : unitaire et le vrai serveur sur un port
  local, la liste de la réserve, la dernière utilisation et le retrait ; 7 tests.
- [catalogue.fr.md](catalogue.fr.md) — `test/packs/catalogue.test.mjs` : unitaire, `runtime/packs.json`
  face à la boîte à outils ; 3 tests.
- [command.fr.md](command.fr.md) — `test/packs/command.test.mjs` : unitaire avec un npm de doublure,
  la commande `anim-pack` de Claude ; 4 tests.
- [isolation.fr.md](isolation.fr.md) — `test/packs/isolation.test.mjs` : contrôles de texte et un
  processus Node enfant, la réserve tenue hors des chemins de modules du serveur ; 3 tests.
- [record.fr.md](record.fr.md) — `test/packs/record.test.mjs` : le lecteur face à un FIFO, un lien,
  un dossier et un fichier énorme dans la réserve, le serveur dans un processus enfant ; 4 tests.
- [resolve.fr.md](resolve.fr.md) — `test/packs/resolve.test.mjs` : la vérification du build,
  l'aperçu et `check.mjs` qui résolvent un import de pack ; 3 tests.
- [storage-dom.fr.md](storage-dom.fr.md) — `test/packs/storage-dom.test.mjs` : écran dans jsdom,
  Paramètres › Stockage ; 4 tests.

À la main, hors de `npm test` : `test/packs/mock-install.mjs` fait installer à Claude Code, face au
mock de l'API, un pack depuis le vrai registre npm puis construire une animation avec (environ
30 s, réseau).
