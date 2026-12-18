> English : [test-book.md](test-book.md)

# `test/shared/test-book.test.mjs`

Ce cahier, tenu à jour avec les tests : un test sans entrée, ou une entrée sans test, fait échouer `npm test`. Chapitre : [README.fr.md](README.fr.md)

## `test/shared/test-book.test.mjs`

`scripts/test-book.mjs` lancé en processus enfant, sur cette copie et sur de petits arbres inventés dans un dossier temporaire.

### `the real book : every test and every browser suite has its entry, in both languages`

Sans lui, le cahier pourrirait au premier nouveau test, et personne ne le verrait.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `test-book.mjs --check` sur la copie sort avec 0 et affiche exactement `missing, stale or empty entries : 0`.
- **Données** — cette copie : `test/` et `docs/tests/`.
- **Limites** — une entrée est « remplie » quand elle a une première ligne et un `<details>` : que son texte soit juste, c'est l'affaire du lecteur, et de la vérification des faits.
</details>

### `a whole made-up book has no problem ; the count names each folder`

Montre qu'un cahier dans la forme décrite passe, accents graves dans le nom d'un test compris.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sur l'arbre inventé, le script sort avec 0 et affiche `browser : 1 files, one entry each`, `chat : 1 files, 2 tests`, et 0 problème.
- **Données** — un fichier de test avec `sends` et ``a `quoted` one's`` (écrit entre guillemets doubles), une suite navigateur, le lanceur, une fixture, et les six pages d'un petit cahier.
- **Limites** — un seul dossier de fonctionnalité, une seule suite.
</details>

### `a missing, stale or empty entry, a page with no twin and unnamed data are each named`

Prouve que chaque sorte de trou est attrapée, nommée avec sa page et sa ligne, donc que le vert du vrai cahier veut dire quelque chose.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — sortie 1 et exactement neuf lignes, dans l'ordre : une entrée pour `test/browser/tabz.mjs`, qui n'est pas une suite ; une entrée pour un test disparu (ligne 14 du `chat.md` inventé) ; `tabs.mjs` et `receives` sans entrée anglaise ; une entrée sans `<details>` (ligne 3 de son `chat.fr.md`) ; `receives` sans entrée française ; `extra.md` sans jumelle ; l'index français qui ne nomme ni `test/browser/run.mjs` ni `test/fixtures/sample.md`.
- **Données** — le petit cahier du test précédent, modifié en cinq endroits.
- **Limites** — une seconde entrée pour le même test n'est pas essayée.
</details>

### `--skeleton prints the headings of a folder, and names an unknown one`

Un nouveau fichier de test reçoit ses titres tout faits : écrire ses entrées part des noms exacts.

<details><summary>Vérifie, données, limites</summary>

- **Vérifie** — `--skeleton chat` affiche le titre du fichier et les deux titres de test, le nom à accents graves dans une portée à doubles accents graves ; `--skeleton chatt` sort avec 2 et `no such folder : chatt — the folders : browser, chat`.
- **Données** — les fichiers de test inventés.
- **Limites** — un seul dossier.
</details>
