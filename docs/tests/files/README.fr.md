> English : [README.md](README.md)

# Fichiers — les tests (`test/files/`)

Ces tests gardent Fichiers dans ses deux dossiers : `work/` et le dossier de Claude. La plupart
lancent le vrai serveur du studio dans le processus du test, sur un `work/` temporaire qui contient
des liens vers l'extérieur, et l'appellent en HTTP ; un fait tourner le `files.js` de la page dans
jsdom. Aucun fichier hors du dossier temporaire n'est touché.

Page de la fonctionnalité : [files](../../features/files/README.fr.md) · Le cahier : [README.fr.md](../README.fr.md)

- [files.fr.md](files.fr.md) — `test/files/files.test.mjs` : les routes de liste, lecture brute,
  envoi, zip et suppression, contre le vrai serveur ; un test lance `files.mjs` dans un processus
  enfant (8 tests).
- [files-roots.fr.md](files-roots.fr.md) — `test/files/files-roots.test.mjs` : les deux racines,
  « Mes fichiers » et « Claude », contre le vrai serveur (5 tests).
- [files-search.fr.md](files-search.fr.md) — `test/files/files-search.test.mjs` : la recherche
  derrière la liste @, contre le vrai serveur (8 tests).
- [files-text.fr.md](files-text.fr.md) — `test/files/files-text.test.mjs` : les routes de lecture
  et d'enregistrement de l'éditeur, contre le vrai serveur (4 tests).
- [protected-writes.fr.md](protected-writes.fr.md) — `test/files/protected-writes.test.mjs` : les
  fichiers qui décident de ce que `claude` exécute ne sont jamais écrits par le studio, contre le vrai
  serveur (8 tests).
- [upload-overwrite.fr.md](upload-overwrite.fr.md) — `test/files/upload-overwrite.test.mjs` :
  envoyer un fichier dont le nom est pris, écran dans jsdom (3 tests).
