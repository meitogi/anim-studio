> English : [README.md](README.md)

# Core et app — les tests (`test/core-split/`)

Ces tests protègent la séparation entre anim-studio core (l'image) et l'app (le code mis à jour sur
place) : une mise à jour signée installée ou refusée, le lanceur qui choisit et se replie, les
entrées de core liées à sa version, le panneau de mise à jour de la page. Des fichiers unitaires sur
des dossiers temporaires et de fausses apps, une passerelle lancée sur un port local, un fichier
d'écran dans jsdom.

Page de la fonctionnalité : [core-split](../../features/core-split/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [archive.fr.md](archive.fr.md) — `test/core-split/archive.test.mjs` : unitaire, les règles de
  version, le format tar, ce qui va dans une archive de l'app ; 4 tests.
- [core-inputs.fr.md](core-inputs.fr.md) — `test/core-split/core-inputs.test.mjs` : unitaire, les
  fichiers qui font core et leur empreinte enregistrée ; 3 tests.
- [launch.fr.md](launch.fr.md) — `test/core-split/launch.test.mjs` : unitaire avec des processus
  enfants, le lanceur et de fausses apps ; 3 tests.
- [page.fr.md](page.fr.md) — `test/core-split/page.test.mjs` : écran dans jsdom, la ligne de version
  et le panneau de mise à jour ; 7 tests.
- [release.fr.md](release.fr.md) — `test/core-split/release.test.mjs` : contrôles de texte du
  Dockerfile, des fichiers compose et du workflow CI, et la comparaison des couches ; 4 tests.
- [update-download.fr.md](update-download.fr.md) — `test/core-split/update-download.test.mjs` :
  unitaire, la mesure de ce qu'une mise à jour télécharge ; 3 tests.
- [update.fr.md](update.fr.md) — `test/core-split/update.test.mjs` : unitaire et une passerelle sur
  un port local, le chemin de la mise à jour signée ; 9 tests.
